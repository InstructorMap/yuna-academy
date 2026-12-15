begin;
-- Dormant AC issuance; no financial activation, no synthetic balances.
create table public.acsa_partner_promo_budget(
 id smallint primary key check(id=1),
 approved_cents bigint not null default 0 check(approved_cents>=0),
 issued_cents bigint not null default 0 check(issued_cents>=0 and issued_cents<=approved_cents)
);
insert into public.acsa_partner_promo_budget(id) values(1);
alter table public.acsa_partner_promo_budget enable row level security;
revoke all on public.acsa_partner_promo_budget from public,anon,authenticated,service_role;
alter table public.acsa_partner_coin_lots add column lot_kind text not null default 'legacy' check(lot_kind in ('legacy','principal','promo'));
alter table public.acsa_partner_coin_lots drop constraint acsa_partner_coin_lots_operation_id_key;
alter table public.acsa_partner_coin_lots add constraint acsa_partner_coin_lots_operation_kind_key unique(operation_id,lot_kind);
create or replace function acsa_partner_private.wallet_request(p_actor uuid,p_kind text,p_amount bigint,p_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.acsa_partners%rowtype;cfg public.acsa_partner_program%rowtype;old public.acsa_partner_wallet_operations%rowtype;op uuid:=gen_random_uuid();available bigint;credit bigint;answer jsonb;pid uuid;bonus bigint;budget public.acsa_partner_promo_budget%rowtype;
begin
 if p_actor is null or p_key is null or p_kind is null or p_kind not in ('convert','payout') or p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_request';end if;
 select * into cfg from public.acsa_partner_program where id=1 for share;
 if not found or not cfg.operations_enabled then raise exception 'pilot_disabled';end if;
 select * into a from public.acsa_partners where user_id=p_actor for update;
 if not found or a.status<>'approved' then raise exception 'forbidden';end if;
 select * into old from public.acsa_partner_wallet_operations where partner_id=a.id and request_key=p_key;
 if found then
  if old.kind<>p_kind or old.amount_cents<>p_amount then raise exception 'idempotency_conflict';end if;
  return old.result;
 end if;
 if exists(select 1 from public.acsa_partner_recovery_cases where partner_id=a.id and resolved_at is null) then raise exception 'financial_review_required';end if;
 select coalesce(sum(amount),0) into available from public.acsa_partner_ledger where partner_id=a.id and unit='ARS_CENT' and bucket='available';
 if available<p_amount then raise exception 'insufficient_balance';end if;
 if p_kind='payout' then
  if p_amount<cfg.minimum_payout_cents then raise exception 'minimum_payout';end if;
  insert into public.acsa_partner_payouts(partner_id,request_key,amount_cents) values(a.id,p_key,p_amount) returning id into pid;
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','available',-p_amount,'payout_reserve'),(a.id,op,2,'ARS_CENT','reserved',p_amount,'payout_reserve');
  answer:=jsonb_build_object('state','requested','payout_id',pid,'amount_cents',p_amount,'operation_id',op);
 else
  credit:=p_amount+floor(p_amount::numeric*cfg.conversion_bonus_bps/10000)::bigint;
  if credit>100000000000 then raise exception 'invalid_credit';end if;
  bonus:=credit-p_amount;
  select * into budget from public.acsa_partner_promo_budget where id=1 for update;
  if not found or budget.issued_cents+bonus>budget.approved_cents then raise exception 'promo_budget_unavailable';end if;
  update public.acsa_partner_promo_budget set issued_cents=issued_cents+bonus where id=1;
  insert into public.acsa_partner_coin_lots(partner_id,operation_id,issued_ac_cents,remaining_ac_cents,expires_at,lot_kind) values(a.id,op,p_amount,p_amount,clock_timestamp()+make_interval(months=>cfg.coin_valid_months),'principal');
  if bonus>0 then insert into public.acsa_partner_coin_lots(partner_id,operation_id,issued_ac_cents,remaining_ac_cents,expires_at,lot_kind) values(a.id,op,bonus,bonus,clock_timestamp()+make_interval(months=>cfg.coin_valid_months),'promo');end if;
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','available',-p_amount,'convert'),(a.id,op,2,'AC_CENT','coins',credit,'convert');
  answer:=jsonb_build_object('state','converted','amount_cents',p_amount,'credit_ac_cents',credit,'operation_id',op);
 end if;
 insert into public.acsa_partner_wallet_operations(id,partner_id,request_key,kind,amount_cents,result) values(op,a.id,p_key,p_kind,p_amount,answer);
 return answer;
end $$;
-- Expire only unreserved remaining credit, with a matching ledger entry for each lot.
create function acsa_partner_private.expire_coin_lots(p_actor uuid,p_partner uuid) returns bigint
language plpgsql security invoker set search_path='' as $$
declare a public.acsa_partners%rowtype; l public.acsa_partner_coin_lots%rowtype; total bigint:=0; balance bigint;
begin
 if not exists(select 1 from public.acsa_partner_program where id=1 and operations_enabled for share) then raise exception 'pilot_disabled';end if;
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 select * into a from public.acsa_partners where id=p_partner for update;
 if not found then raise exception 'partner_missing';end if;
 select coalesce(sum(amount),0) into balance from public.acsa_partner_ledger where partner_id=a.id and bucket='coins' and unit='AC_CENT';
 if balance is distinct from (select coalesce(sum(remaining_ac_cents),0) from public.acsa_partner_coin_lots where partner_id=a.id) then raise exception 'ledger_mismatch';end if;
 for l in select * from public.acsa_partner_coin_lots where partner_id=a.id and expires_at<=clock_timestamp() and remaining_ac_cents>0 order by expires_at,id for update loop
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,gen_random_uuid(),1,'AC_CENT','coins',-l.remaining_ac_cents,'expire');
  update public.acsa_partner_coin_lots set remaining_ac_cents=0 where id=l.id;
  total:=total+l.remaining_ac_cents;
 end loop;
 return total;
end $$;
revoke all on function acsa_partner_private.expire_coin_lots(uuid,uuid) from public,anon,authenticated,service_role;

-- An actual charge can be quoted, not paid or reduced, in this phase.
-- The reservation is deliberately non-consuming until the checkout bridge can settle
-- a net payment atomically, and it cannot be used as payment evidence.
create table public.acsa_partner_coin_reservations(
 id uuid primary key default gen_random_uuid(),
 partner_id uuid not null references public.acsa_partners(id),
 charge_id uuid not null references public.acsa_tariff_charges(id),
 request_key uuid not null,
 amount_ac_cents bigint not null check(amount_ac_cents>0 and amount_ac_cents<=100000000000),
 gross_cents bigint not null check(gross_cents>amount_ac_cents),
 state text not null default 'reserved' check(state in ('reserved','cancelled','expired')),
 expires_at timestamptz not null,
 created_at timestamptz not null default clock_timestamp(),
 unique(partner_id,request_key)
);
create unique index acsa_partner_coin_one_reservation on public.acsa_partner_coin_reservations(charge_id) where state='reserved';
create table public.acsa_partner_coin_allocations(
 reservation_id uuid not null references public.acsa_partner_coin_reservations(id),
 lot_id uuid not null references public.acsa_partner_coin_lots(id),
 amount_ac_cents bigint not null check(amount_ac_cents>0),
 primary key(reservation_id,lot_id)
);
alter table public.acsa_partner_coin_reservations enable row level security;
alter table public.acsa_partner_coin_allocations enable row level security;
revoke all on public.acsa_partner_coin_reservations,public.acsa_partner_coin_allocations from public,anon,authenticated,service_role;
create function acsa_partner_private.reserve_coin_redemption(p_actor uuid,p_charge uuid,p_amount bigint,p_key uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare cfg public.acsa_partner_program%rowtype; c public.acsa_tariff_contracts%rowtype; d public.acsa_tariff_charges%rowtype; a public.acsa_partners%rowtype; old public.acsa_partner_coin_reservations%rowtype; r uuid; l record; remaining bigint; take bigint; until_at timestamptz; cap bigint;
begin
 select * into cfg from public.acsa_partner_program where id=1 for share;
 if not found or not cfg.operations_enabled then raise exception 'pilot_disabled';end if;
 if p_actor is null or p_charge is null or p_key is null or p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_request';end if;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=p_charge for update of t;
 if not found or c.user_id<>p_actor then raise exception 'forbidden';end if;
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 select * into a from public.acsa_partners where user_id=p_actor for update;
 if not found or a.status<>'approved' then raise exception 'forbidden';end if;
 select * into old from public.acsa_partner_coin_reservations where partner_id=a.id and request_key=p_key;
 if found then
  if old.charge_id<>p_charge or old.amount_ac_cents<>p_amount then raise exception 'idempotency_conflict';end if;
  return jsonb_build_object('reservation_id',old.id,'state',case when old.state='reserved' and old.expires_at<=clock_timestamp() then 'expired' else old.state end,'credit_ac_cents',old.amount_ac_cents,'cash_due_preview_cents',old.gross_cents-old.amount_ac_cents,'executable',false);
 end if;
 if exists(select 1 from public.acsa_partner_recovery_cases where partner_id=a.id and resolved_at is null) then raise exception 'financial_review_required';end if;
 if d.concept<>'installment' or d.status<>'pending' or d.amount_cents<=p_amount or exists(select 1 from public.acsa_tariff_orders where charge_id=d.id) then raise exception 'charge_ineligible';end if;
 if not exists(select 1 from public.acsa_tariff_plans where course_id=c.course_id and pricing_status='approved') then raise exception 'price_unavailable';end if;
 -- Conservative cap on the lower of current approved list and contracted net installment.
 select floor(least(installment_cents,d.amount_cents)::numeric*cfg.max_redemption_bps/10000)::bigint into cap from public.acsa_tariff_plans where course_id=c.course_id and pricing_status='approved';
 if cap is null or p_amount>cap then raise exception 'redemption_limit';end if;
 update public.acsa_partner_coin_reservations set state='expired' where partner_id=a.id and state='reserved' and expires_at<=clock_timestamp();
 if exists(select 1 from public.acsa_partner_coin_reservations where charge_id=d.id and state='reserved') then raise exception 'reservation_exists';end if;
 until_at:=clock_timestamp()+interval '15 minutes';
 insert into public.acsa_partner_coin_reservations(partner_id,charge_id,request_key,amount_ac_cents,gross_cents,expires_at) values(a.id,d.id,p_key,p_amount,d.amount_cents,until_at) returning id into r;
 remaining:=p_amount;
 for l in
  select cl.id,cl.remaining_ac_cents,coalesce((select sum(al.amount_ac_cents) from public.acsa_partner_coin_allocations al join public.acsa_partner_coin_reservations re on re.id=al.reservation_id where al.lot_id=cl.id and re.state='reserved' and re.expires_at>clock_timestamp()),0)::bigint as reserved
  from public.acsa_partner_coin_lots cl where cl.partner_id=a.id and cl.expires_at>until_at and cl.remaining_ac_cents>0 order by cl.expires_at,cl.id for update of cl
 loop
  take:=least(remaining,greatest(l.remaining_ac_cents-l.reserved,0));
  if take>0 then insert into public.acsa_partner_coin_allocations values(r,l.id,take);remaining:=remaining-take;end if;
  exit when remaining=0;
 end loop;
 if remaining<>0 then raise exception 'insufficient_coins';end if;
 return jsonb_build_object('reservation_id',r,'state','reserved','credit_ac_cents',p_amount,'cash_due_preview_cents',d.amount_cents-p_amount,'executable',false);
end $$;
revoke all on function acsa_partner_private.reserve_coin_redemption(uuid,uuid,bigint,uuid) from public,anon,authenticated,service_role;
create function acsa_partner_private.cancel_coin_reservation(p_actor uuid,p_reservation uuid) returns text
language plpgsql security invoker set search_path='' as $$
declare a public.acsa_partners%rowtype; r public.acsa_partner_coin_reservations%rowtype;
begin
 if not exists(select 1 from public.acsa_partner_program where id=1 and operations_enabled for share) then raise exception 'pilot_disabled';end if;
 select * into a from public.acsa_partners where user_id=p_actor for update;
 if not found then raise exception 'forbidden';end if;
 select * into r from public.acsa_partner_coin_reservations where id=p_reservation and partner_id=a.id for update;
 if not found then raise exception 'forbidden';end if;
 if r.state='reserved' then update public.acsa_partner_coin_reservations set state=case when expires_at<=clock_timestamp() then 'expired' else 'cancelled' end where id=r.id returning * into r;end if;
 return r.state;
end $$;
revoke all on function acsa_partner_private.cancel_coin_reservation(uuid,uuid) from public,anon,authenticated,service_role;
do $$ begin
 if (select operations_enabled from public.acsa_partner_program where id=1) or (select approved_cents from public.acsa_partner_promo_budget where id=1)<>0 or has_function_privilege('service_role','acsa_partner_private.reserve_coin_redemption(uuid,uuid,bigint,uuid)','EXECUTE') or has_function_privilege('authenticated','acsa_partner_private.reserve_coin_redemption(uuid,uuid,bigint,uuid)','EXECUTE') or has_table_privilege('service_role','public.acsa_partner_promo_budget','UPDATE') or has_table_privilege('service_role','public.acsa_partner_ledger','INSERT') then raise exception 'unsafe_financial_permissions';end if;
end $$;
commit;