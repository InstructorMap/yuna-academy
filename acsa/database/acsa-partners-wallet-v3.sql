begin;
-- Wallet v3. Quotes and candidate commissions only; production posting remains hard disabled.
create table public.acsa_partner_payouts (
 id uuid primary key default gen_random_uuid(),
 partner_id uuid not null references public.acsa_partners(id) on delete restrict,
 request_key uuid not null,
 amount_cents bigint not null check(amount_cents>0 and amount_cents<=100000000000),
 status text not null default 'requested' check(status in ('requested','approved','paid','rejected','cancelled')),
 created_at timestamptz not null default now(),
 unique(partner_id,request_key)
);
create table public.acsa_partner_coin_lots (
 id uuid primary key default gen_random_uuid(),
 partner_id uuid not null references public.acsa_partners(id) on delete restrict,
 operation_id uuid not null unique,
 issued_ac_cents bigint not null check(issued_ac_cents>0),
 remaining_ac_cents bigint not null check(remaining_ac_cents>=0 and remaining_ac_cents<=issued_ac_cents),
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
create table public.acsa_partner_commissions (
 id uuid primary key default gen_random_uuid(),
 partner_id uuid not null references public.acsa_partners(id) on delete restrict,
 referral_id uuid not null references public.acsa_partner_referrals(id) on delete restrict,
 charge_id uuid not null unique references public.acsa_tariff_charges(id) on delete restrict,
 payment_id text not null unique,
 eligible_cents bigint not null check(eligible_cents>0),
 commission_cents bigint not null check(commission_cents>0 and commission_cents<=eligible_cents),
 state text not null default 'pending' check(state in ('pending','released','reversed','review')),
 available_after timestamptz not null,
 created_at timestamptz not null default now()
);
create index partner_payouts_owner_idx on public.acsa_partner_payouts(partner_id,created_at);
create index partner_coin_lots_owner_idx on public.acsa_partner_coin_lots(partner_id,expires_at);
create index partner_commissions_owner_idx on public.acsa_partner_commissions(partner_id,created_at);
alter table public.acsa_partner_payouts enable row level security;
alter table public.acsa_partner_coin_lots enable row level security;
alter table public.acsa_partner_commissions enable row level security;
revoke all on public.acsa_partner_payouts,public.acsa_partner_coin_lots,public.acsa_partner_commissions from public,anon,authenticated,service_role;
grant select on public.acsa_partner_payouts,public.acsa_partner_coin_lots,public.acsa_partner_commissions to service_role;
-- No writes to any financial table by API roles. The next release must explicitly add audited posting.
create function public.acsa_partner_commission_calc(p_concept text,p_amount bigint,p_registration bigint,p_installment bigint,p_count integer,p_reg_bps integer,p_inst_bps integer) returns bigint language plpgsql immutable security invoker set search_path='' as $$
begin
 if p_amount is null or p_amount<0 or p_amount>100000000000 or p_registration is null or p_registration<0 or p_registration>100000000000 or p_installment is null or p_installment<0 or p_installment>100000000000 or p_count is null or p_count not between 1 and 36 or p_reg_bps is null or p_reg_bps not between 0 and 3500 or p_inst_bps is null or p_inst_bps not between 0 and 1000 then raise exception 'invalid_amount';end if;
 case p_concept
 when 'registration' then return floor(p_amount::numeric*p_reg_bps/10000)::bigint;
 when 'installment' then return floor(p_amount::numeric*p_inst_bps/10000)::bigint;
 when 'gda' then return 0;
 when 'full' then
  if p_amount<p_registration+p_installment*p_count then raise exception 'invalid_full';end if;
  return floor((p_registration::numeric*p_reg_bps+p_installment::numeric*p_count*p_inst_bps)/10000)::bigint;
 else raise exception 'invalid_concept';
 end case;
end $$;
create function public.acsa_partner_wallet(p_actor uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare a public.acsa_partners%rowtype; cfg public.acsa_partner_program%rowtype; amounts jsonb; entries jsonb; payouts jsonb; lots jsonb; candidates jsonb;
begin
 select * into a from public.acsa_partners where user_id=p_actor;
 if not found then raise exception 'forbidden';end if;
 select * into cfg from public.acsa_partner_program where id=1;
 select coalesce(jsonb_object_agg(bucket,total),'{}'::jsonb) into amounts from (select bucket,sum(amount) total from public.acsa_partner_ledger where partner_id=a.id group by bucket) s;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into entries from (select operation_id,unit,bucket,amount,event_type,created_at from public.acsa_partner_ledger where partner_id=a.id order by created_at desc,id limit 100) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into payouts from (select id,amount_cents,status,created_at from public.acsa_partner_payouts where partner_id=a.id order by created_at desc limit 100) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.expires_at),'[]'::jsonb) into lots from (select remaining_ac_cents,expires_at from public.acsa_partner_coin_lots where partner_id=a.id and remaining_ac_cents>0 order by expires_at limit 100) x;
 -- Strictly estimates; no amount is owed or posted based on this query.
 with eligible as (
 select d.id,d.concept,d.amount_cents,d.paid_at,public.acsa_partner_commission_calc(d.concept,d.amount_cents,c.registration_cents,c.installment_cents,c.installment_count,r.registration_bps,r.installment_bps) as estimated
 from public.acsa_partner_referrals r join public.acsa_tariff_contracts c on c.user_id=r.student_id and c.course_id=r.course_id
 join public.acsa_tariff_charges d on d.contract_id=c.id
 join public.acsa_tariff_orders o on o.charge_id=d.id and o.paid_payment_id=d.payment_id
 join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=d.payment_id
 where r.partner_id=a.id and a.status='approved' and d.concept<>'gda' and d.status='paid' and o.status='paid' and e.status='approved' and o.currency='ARS' and c.currency='ARS' and o.collector_id is not null and d.amount_cents=o.amount_cents and e.amount_cents=d.amount_cents and d.paid_at>=r.created_at and c.created_at>=r.created_at and not exists(select 1 from public.acsa_partner_commissions x where x.charge_id=d.id))
 select jsonb_build_object('count',count(*),'estimated_gross_cents',coalesce(sum(estimated),0)) into candidates from eligible;
 return jsonb_build_object('enabled',cfg.operations_enabled,'status',a.status,'balances',amounts,'movements',entries,'payouts',payouts,'coin_lots',lots,'candidates',candidates,'minimum_payout_cents',cfg.minimum_payout_cents,'bonus_bps',cfg.conversion_bonus_bps,'max_redemption_bps',cfg.max_redemption_bps,'hold_days',cfg.hold_days,'valid_months',cfg.coin_valid_months);
end $$;
create function public.acsa_partner_wallet_quote(p_actor uuid,p_kind text,p_amount bigint,p_course text default null) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare a public.acsa_partners%rowtype;cfg public.acsa_partner_program%rowtype;bal bigint; credits bigint; ar public.acsa_tariff_plans%rowtype; eligible bigint; cap bigint; available_coins bigint;
begin
 select * into a from public.acsa_partners where user_id=p_actor;
 if not found then raise exception 'forbidden';end if;
 select * into cfg from public.acsa_partner_program where id=1;
 if p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_amount';end if;
 select coalesce(sum(amount),0) into bal from public.acsa_partner_ledger where partner_id=a.id and bucket='available';
 if p_kind='convert' then
  credits:=p_amount+floor(p_amount::numeric*cfg.conversion_bonus_bps/10000)::bigint;
  return jsonb_build_object('kind',p_kind,'amount_cents',p_amount,'credit_ac_cents',credits,'balance_cents',bal,'sufficient',bal>=p_amount,'executable',false,'reason','pilot_disabled');
 elsif p_kind='payout' then
  return jsonb_build_object('kind',p_kind,'amount_cents',p_amount,'minimum_cents',cfg.minimum_payout_cents,'meets_minimum',p_amount>=cfg.minimum_payout_cents,'sufficient',bal>=p_amount,'executable',false,'reason','pilot_disabled');
 elsif p_kind='redeem' then
  select * into ar from public.acsa_tariff_plans where course_id=p_course and pricing_status='approved';
  if not found then raise exception 'price_unavailable';end if;
  -- Illustrative cap on a list-price installment only; actual discounts and contract eligibility checked in future checkout.
  eligible:=ar.installment_cents;
  cap:=floor(eligible::numeric*cfg.max_redemption_bps/10000)::bigint;
  select coalesce(sum(remaining_ac_cents),0) into available_coins from public.acsa_partner_coin_lots where partner_id=a.id and expires_at>now();
  return jsonb_build_object('kind',p_kind,'course',p_course,'list_installment_cents',eligible,'cap_ac_cents',cap,'requested_ac_cents',p_amount,'available_ac_cents',available_coins,'within_cap',p_amount<=cap,'sufficient',available_coins>=p_amount,'executable',false,'reason','pilot_disabled');
 else raise exception 'invalid_kind';end if;
end $$;
create function public.acsa_partner_finance_overview(p_actor uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 return jsonb_build_object('enabled',false,'partner_count',(select count(*) from public.acsa_partners),'ledger_entries',(select count(*) from public.acsa_partner_ledger),'pending_cents',(select coalesce(sum(amount),0) from public.acsa_partner_ledger where bucket='pending'),'available_cents',(select coalesce(sum(amount),0) from public.acsa_partner_ledger where bucket='available'),'reserved_cents',(select coalesce(sum(amount),0) from public.acsa_partner_ledger where bucket='reserved'),'coins_ac_cents',(select coalesce(sum(amount),0) from public.acsa_partner_ledger where bucket='coins'),'requests',(select count(*) from public.acsa_partner_payouts where status in ('requested','approved')),'commission_records',(select count(*) from public.acsa_partner_commissions));
end $$;
revoke all on function public.acsa_partner_commission_calc(text,bigint,bigint,bigint,integer,integer,integer),public.acsa_partner_wallet(uuid),public.acsa_partner_wallet_quote(uuid,text,bigint,text),public.acsa_partner_finance_overview(uuid) from public,anon,authenticated,service_role;
grant execute on function public.acsa_partner_commission_calc(text,bigint,bigint,bigint,integer,integer,integer),public.acsa_partner_wallet(uuid),public.acsa_partner_wallet_quote(uuid,text,bigint,text),public.acsa_partner_finance_overview(uuid) to service_role;
do $$ begin
 if public.acsa_partner_commission_calc('registration',6000000,6000000,6000000,12,2000,500)<>1200000 or public.acsa_partner_commission_calc('full',84000000,6000000,6000000,12,3000,1000)<>9000000 or public.acsa_partner_commission_calc('gda',6000000,6000000,6000000,12,3500,1000)<>0 then raise exception 'math';end if;
 if has_table_privilege('service_role','public.acsa_partner_ledger','INSERT') or has_table_privilege('service_role','public.acsa_partner_payouts','INSERT') or has_function_privilege('authenticated','public.acsa_partner_wallet(uuid)','EXECUTE') or (select operations_enabled from public.acsa_partner_program where id=1) then raise exception 'unexpected financial permission';end if;
end $$;
commit;