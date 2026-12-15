begin;
-- Owner-only dormant financial lifecycle; no new API execution grants.
create table public.acsa_partner_recovery_cases (
 id uuid primary key default gen_random_uuid(),
 commission_id uuid not null unique references public.acsa_partner_commissions(id),
 partner_id uuid not null references public.acsa_partners(id),
 reason text not null check(reason in ('partial_refund','refund_shortfall')),
 outstanding_cents bigint not null check(outstanding_cents>=0),
 verification_id uuid not null references public.acsa_payhub_verifications(id),
 created_at timestamptz not null default now(),
 resolved_at timestamptz,
 check(reason<>'refund_shortfall' or outstanding_cents>0)
);
alter table public.acsa_partner_recovery_cases enable row level security;
revoke all on public.acsa_partner_recovery_cases from public,anon,authenticated,service_role;
-- A case is a review hold, not a debit or a claim against unrelated coin lots.
create function acsa_partner_private.commission_lifecycle(p_actor uuid,p_commission uuid,p_verification uuid,p_action text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare cfg public.acsa_partner_program%rowtype; v public.acsa_payhub_verifications%rowtype; c public.acsa_partner_commissions%rowtype; a public.acsa_partners%rowtype; d public.acsa_tariff_charges%rowtype; o public.acsa_tariff_orders%rowtype; pe public.acsa_tariff_payment_events%rowtype; available bigint; pending bigint; recovered bigint; missing bigint; op uuid:=gen_random_uuid();
begin
 select * into cfg from public.acsa_partner_program where id=1 for share;
 if not found or not cfg.operations_enabled then raise exception 'pilot_disabled';end if;
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 if p_action is null or p_action not in ('release','reverse') then raise exception 'invalid_action';end if;
 select * into v from public.acsa_payhub_verifications where id=p_verification;
 if not found or v.checked_by<>p_actor or v.verified_charge_id is null or v.provider_checked_at is null or v.provider_checked_at<clock_timestamp()-interval '5 minutes' or v.provider_checked_at>clock_timestamp()+interval '30 seconds' then raise exception 'verification_ineligible';end if;
 perform 1 from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=v.verified_charge_id for update of t;
 if not found then raise exception 'contract_missing';end if;
 select * into d from public.acsa_tariff_charges where id=v.verified_charge_id for update;
 select * into o from public.acsa_tariff_orders where id=v.order_id for update;
 select * into pe from public.acsa_tariff_payment_events where payment_id=v.verified_payment_id for update;
 if d.id is null or o.id is null or pe.payment_id is null or o.charge_id<>d.id or pe.order_id<>o.id or d.payment_id is distinct from v.verified_payment_id or o.paid_payment_id is distinct from v.verified_payment_id or o.collector_id is distinct from v.verified_collector_id or o.currency<>'ARS' or d.amount_cents<>v.amount_cents or o.amount_cents<>d.amount_cents or pe.amount_cents<>d.amount_cents then raise exception 'payment_mismatch';end if;
 if v.id is distinct from (select id from public.acsa_payhub_verifications where order_id=o.id order by checked_at desc,id desc limit 1) or pe.updated_at>v.provider_checked_at then raise exception 'verification_superseded';end if;
 select * into c from public.acsa_partner_commissions where id=p_commission;
 if not found or c.charge_id<>d.id or c.payment_id<>v.verified_payment_id or c.eligible_cents<>d.amount_cents then raise exception 'commission_mismatch';end if;
 -- Same partner-row lock used by wallet requests and initial booking.
 select * into a from public.acsa_partners where id=c.partner_id for update;
 if not found then raise exception 'partner_missing';end if;
 select * into c from public.acsa_partner_commissions where id=p_commission for update;
 if p_action='release' then
  if v.classification<>'approved' or not v.eligible_for_review or v.refunded_cents<>0 or o.status<>'paid' or d.status<>'paid' or pe.status<>'approved' then raise exception 'payment_ineligible';end if;
  if c.state='released' then return jsonb_build_object('state','released','replayed',true);end if;
  if c.state<>'pending' or c.available_after>clock_timestamp() or a.status<>'approved' then raise exception 'not_releasable';end if;
  if exists(select 1 from public.acsa_partner_recovery_cases where partner_id=a.id and resolved_at is null) then raise exception 'financial_review_required';end if;
  select coalesce(sum(amount),0) into pending from public.acsa_partner_ledger where partner_id=a.id and bucket='pending' and unit='ARS_CENT';
  if pending<c.commission_cents then raise exception 'ledger_mismatch';end if;
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','pending',-c.commission_cents,'release'),(a.id,op,2,'ARS_CENT','available',c.commission_cents,'release');
  update public.acsa_partner_commissions set state='released' where id=c.id;
  return jsonb_build_object('state','released','replayed',false);
 end if;
 if v.classification='partial_refund' and v.refunded_cents>0 and v.refunded_cents<v.amount_cents then
  if c.state not in ('pending','released') then raise exception 'not_reversible';end if;
  insert into public.acsa_partner_recovery_cases(commission_id,partner_id,reason,outstanding_cents,verification_id) values(c.id,a.id,'partial_refund',0,v.id) on conflict(commission_id) do nothing;
  return jsonb_build_object('state','review','reason','partial_refund','financial_hold',true);
 end if;
 if not ((v.classification='refunded' and v.refunded_cents=v.amount_cents) or v.classification='charged_back') then raise exception 'not_refunded';end if;
 if c.state='reversed' then return jsonb_build_object('state','reversed','replayed',true);end if;
 if c.state not in ('pending','released') then raise exception 'not_reversible';end if;
 if c.state='pending' then
  select coalesce(sum(amount),0) into pending from public.acsa_partner_ledger where partner_id=a.id and bucket='pending' and unit='ARS_CENT';
  if pending<c.commission_cents then raise exception 'ledger_mismatch';end if;
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','pending',-c.commission_cents,'reversal');
  missing:=0;
 else
  select coalesce(sum(amount),0) into available from public.acsa_partner_ledger where partner_id=a.id and bucket='available' and unit='ARS_CENT';
  if available<0 then raise exception 'ledger_mismatch';end if;
  recovered:=least(available,c.commission_cents);missing:=c.commission_cents-recovered;
  if recovered>0 then insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','available',-recovered,'reversal');end if;
 end if;
 if missing>0 then
  insert into public.acsa_partner_recovery_cases(commission_id,partner_id,reason,outstanding_cents,verification_id) values(c.id,a.id,'refund_shortfall',missing,v.id)
  on conflict(commission_id) do update set reason='refund_shortfall',outstanding_cents=excluded.outstanding_cents,verification_id=excluded.verification_id,resolved_at=null;
 end if;
 update public.acsa_partner_commissions set state='reversed' where id=c.id;
 return jsonb_build_object('state','reversed','shortfall_cents',missing,'replayed',false);
end $$;
revoke all on function acsa_partner_private.commission_lifecycle(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
create or replace function acsa_partner_private.wallet_request(p_actor uuid,p_kind text,p_amount bigint,p_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.acsa_partners%rowtype;cfg public.acsa_partner_program%rowtype;old public.acsa_partner_wallet_operations%rowtype;op uuid:=gen_random_uuid();available bigint;credit bigint;answer jsonb;pid uuid;
begin
 if p_actor is null or p_key is null or p_kind is null or p_kind not in ('convert','payout') or p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_request';end if;
 select * into cfg from public.acsa_partner_program where id=1;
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
  insert into public.acsa_partner_coin_lots(partner_id,operation_id,issued_ac_cents,remaining_ac_cents,expires_at) values(a.id,op,credit,credit,now()+make_interval(months=>cfg.coin_valid_months));
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','available',-p_amount,'convert'),(a.id,op,2,'AC_CENT','coins',credit,'convert');
  answer:=jsonb_build_object('state','converted','amount_cents',p_amount,'credit_ac_cents',credit,'operation_id',op);
 end if;
 insert into public.acsa_partner_wallet_operations(id,partner_id,request_key,kind,amount_cents,result) values(op,a.id,p_key,p_kind,p_amount,answer);
 return answer;
end $$;
-- The existing wallet RPC remains disabled by the program check; do not grant any new role.
do $$ begin
 if (select operations_enabled from public.acsa_partner_program where id=1) or has_function_privilege('service_role','acsa_partner_private.commission_lifecycle(uuid,uuid,uuid,text)','EXECUTE') or has_function_privilege('authenticated','acsa_partner_private.commission_lifecycle(uuid,uuid,uuid,text)','EXECUTE') or has_table_privilege('service_role','public.acsa_partner_ledger','INSERT') or has_table_privilege('authenticated','public.acsa_partner_recovery_cases','SELECT') then raise exception 'unsafe_financial_permissions';end if;
end $$;
commit;