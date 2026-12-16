-- ACSA Rewards / delivery 1. Amounts in minor units (100 = 1 AC or ARS).
-- Independent student ledger. Commercial flags deliberately remain OFF.
create table if not exists acsa_internal.acsa_rewards_settings (
 id smallint primary key check(id=1),
 attribution_enabled boolean not null default false,
 issuance_enabled boolean not null default false,
 checkout_enabled boolean not null default false,
 issuance_bps integer not null default 500 check(issuance_bps between 0 and 1000),
 redemption_bps integer not null default 2000 check(redemption_bps between 0 and 2000),
 hold_days integer not null default 15 check(hold_days>=15),
 referral_step_cents bigint not null default 500000 check(referral_step_cents between 0 and 500000),
 referral_total_cents bigint not null default 1500000 check(referral_total_cents between 0 and 1500000),
 terms_version text not null default 'rewards-pilot-v1'
);
insert into acsa_internal.acsa_rewards_settings(id) values(1) on conflict do nothing;

create table if not exists acsa_internal.acsa_rewards_budgets (
 month_start date primary key check(extract(day from month_start)=1),
 net_collected_cents bigint not null check(net_collected_cents>=0),
 approved_cents bigint not null check(approved_cents>=0),
 issued_cents bigint not null default 0 check(issued_cents>=0 and issued_cents<=approved_cents),
 approved_at timestamptz not null default now(),
 note text not null check(length(note) between 1 and 500)
);
create table if not exists acsa_internal.acsa_rewards_referrals (
 referred_id uuid primary key references public.acsa_students(user_id),
 referrer_id uuid not null references public.acsa_students(user_id),
 course_id text not null,
 accepted_terms text not null,
 created_at timestamptz not null default now(),
 check(referred_id<>referrer_id),
 foreign key(referred_id,course_id) references public.acsa_enrollments(user_id,course_id)
);
create table if not exists acsa_internal.acsa_rewards_lots (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.acsa_students(user_id),
 kind text not null check(kind in ('referral','promo')),
 source_order uuid unique references public.acsa_tariff_orders(id),
 campaign text,
 budget_month date not null references acsa_internal.acsa_rewards_budgets(month_start),
 issued_cents bigint not null check(issued_cents>0),
 remaining_cents bigint not null check(remaining_cents>=0 and remaining_cents<=issued_cents),
 available_at timestamptz not null,
 expires_at timestamptz not null check(expires_at>available_at),
 revoked_at timestamptz,
 created_at timestamptz not null default now(),
 check((kind='referral' and source_order is not null and campaign is null) or
       (kind='promo' and source_order is null and campaign is not null)),
 unique(owner_id,campaign)
);
create index if not exists acsa_rewards_lots_wallet_idx on acsa_internal.acsa_rewards_lots(owner_id,expires_at,id);
create table if not exists acsa_internal.acsa_rewards_orders (
 order_id uuid primary key references public.acsa_tariff_orders(id),
 user_id uuid not null references public.acsa_students(user_id),
 charge_id uuid not null unique references public.acsa_tariff_charges(id),
 request_key uuid not null,
 gross_cents bigint not null check(gross_cents>0),
 coin_cents bigint not null check(coin_cents>0 and coin_cents<gross_cents and coin_cents*5<=gross_cents),
 cash_cents bigint not null check(cash_cents=gross_cents-coin_cents),
 state text not null default 'reserved' check(state in ('reserved','paid','review')),
 created_at timestamptz not null default now(),
 unique(user_id,request_key)
);
create table if not exists acsa_internal.acsa_rewards_allocations (
 order_id uuid not null references acsa_internal.acsa_rewards_orders(order_id),
 lot_id uuid not null references acsa_internal.acsa_rewards_lots(id),
 amount_cents bigint not null check(amount_cents>0),
 primary key(order_id,lot_id)
);
create index if not exists acsa_rewards_allocations_lot_idx on acsa_internal.acsa_rewards_allocations(lot_id);
create table if not exists acsa_internal.acsa_rewards_recovery (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.acsa_students(user_id),
 order_id uuid not null references public.acsa_tariff_orders(id),
 reason text not null,
 created_at timestamptz not null default now(),
 resolved_at timestamptz,
 unique(owner_id,order_id,reason)
);
-- Nothing directly accessible to student/anonymous roles.
do $$
declare t text;
begin
 foreach t in array array['acsa_rewards_settings','acsa_rewards_budgets','acsa_rewards_referrals','acsa_rewards_lots','acsa_rewards_orders','acsa_rewards_allocations','acsa_rewards_recovery'] loop
  execute format('alter table acsa_internal.%I enable row level security',t);
  execute format('revoke all on table acsa_internal.%I from public,anon,authenticated',t);
 end loop;
end $$;

create or replace function acsa_internal.acsa_rewards_cap(p_list bigint,p_gross bigint,p_mode text,p_discount integer,p_concept text,p_course text,p_bps integer)
returns bigint language sql immutable set search_path='' as $$
 select case when p_mode='monthly' and p_discount=0 and p_concept in ('registration','installment')
 and p_list>0 and p_gross>0 and p_bps between 0 and 2000 then
 greatest(0,least(floor(least(p_list,p_gross)::numeric*p_bps/10000)::bigint,
 p_gross-1,case when p_course='paramedico' then p_gross-6000000 else p_gross-1 end))
 else 0 end
$$;

create or replace function acsa_internal.acsa_rewards_budget_limit(p_net bigint,p_approved bigint,p_rate integer)
returns bigint language sql immutable set search_path='' as $$
 select greatest(0,least(coalesce(p_approved,0),floor(greatest(coalesce(p_net,0),0)::numeric*least(greatest(coalesce(p_rate,0),0),1000)/10000)::bigint))
$$;

-- Serialization by wallet to ensure allocation and revocation never double spend.
create or replace function acsa_internal.acsa_rewards_wallet_lock(p_actor uuid)
returns void language sql volatile set search_path='' as $$
 select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('acsa-rewards:'||p_actor::text,0))
$$;
create or replace function acsa_internal.acsa_rewards_spendable(p_actor uuid,p_min_expiry timestamptz)
returns bigint language sql stable set search_path='' as $$
 select coalesce(sum(greatest(l.remaining_cents-coalesce((
  select sum(a.amount_cents) from acsa_internal.acsa_rewards_allocations a
  join acsa_internal.acsa_rewards_orders o on o.order_id=a.order_id
  where a.lot_id=l.id and o.state in ('reserved','review')
 ),0),0)),0)::bigint
 from acsa_internal.acsa_rewards_lots l
 where l.owner_id=p_actor and l.revoked_at is null and l.available_at<=now() and l.expires_at>p_min_expiry
$$;

-- Claim must be initiated by a verified user (edge authenticates actor); one direct
-- attribution in entire academy, before any contract; no partner overlap.
create or replace function public.acsa_rewards_claim(p_actor uuid,p_code uuid,p_course text,p_terms text)
returns text language plpgsql security definer set search_path='' as $$
declare s acsa_internal.acsa_rewards_settings%rowtype; ref uuid;
begin
 select * into s from acsa_internal.acsa_rewards_settings where id=1 for share;
 if not s.attribution_enabled then raise exception 'rewards_attribution_disabled';end if;
 if p_actor is null or p_code is null or p_terms is distinct from s.terms_version then raise exception 'invalid_rewards_claim';end if;
 select user_id into ref from public.acsa_referral_codes where code=p_code;
 if ref is null or ref=p_actor then raise exception 'invalid_referral';end if;
 perform 1 from public.acsa_students where user_id=p_actor for update;
 if not found or not exists(select 1 from public.acsa_enrollments where user_id=p_actor and course_id=p_course and status='pending' and requested_at>=now()-interval '30 days') then raise exception 'enrollment_required';end if;
 if exists(select 1 from public.acsa_tariff_contracts where user_id=p_actor)
 or exists(select 1 from public.acsa_orders where user_id=p_actor and status in ('creating','checkout','paid','review'))
 or exists(select 1 from public.acsa_partners where user_id in (ref,p_actor) and status='approved')
 or exists(select 1 from public.acsa_partner_referrals where student_id=p_actor)
 or exists(select 1 from public.acsa_admins where user_id in (ref,p_actor))
 or exists(select 1 from public.acsa_staff_roles where active and user_id in (ref,p_actor))
 or exists(select 1 from public.acsa_instructor_assignments where active and user_id in (ref,p_actor))
 or not exists(select 1 from public.acsa_enrollments where user_id=ref and status in ('active','completed')) then raise exception 'referral_ineligible';end if;
 insert into acsa_internal.acsa_rewards_referrals(referred_id,referrer_id,course_id,accepted_terms) values(p_actor,ref,p_course,p_terms)
 on conflict(referred_id) do nothing;
 if not exists(select 1 from acsa_internal.acsa_rewards_referrals where referred_id=p_actor and referrer_id=ref and course_id=p_course) then raise exception 'already_attributed';end if;
 return 'attributed';
end $$;

-- Hard bound for issuance: approved amount, reconciled net collections, verified
-- gross cash from paid provider events, all at the configured pilot rate.
create or replace function acsa_internal.acsa_rewards_take_budget(p_amount bigint)
returns date language plpgsql set search_path='' as $$
declare m date:=(date_trunc('month',now() at time zone 'America/Argentina/Buenos_Aires'))::date;
 b acsa_internal.acsa_rewards_budgets%rowtype; s acsa_internal.acsa_rewards_settings%rowtype; proven bigint;
begin
 select * into s from acsa_internal.acsa_rewards_settings where id=1 for share;
 if not s.issuance_enabled or p_amount is null or p_amount<=0 then raise exception 'rewards_issuance_disabled';end if;
 select * into b from acsa_internal.acsa_rewards_budgets where month_start=m for update;
 if not found then raise exception 'budget_not_approved';end if;
 select coalesce(sum(o.amount_cents),0)::bigint into proven
 from public.acsa_tariff_orders o join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=o.paid_payment_id
 where o.status='paid' and e.status='approved' and e.amount_cents=o.amount_cents
 and (o.paid_at at time zone 'America/Argentina/Buenos_Aires')::date>=m
 and (o.paid_at at time zone 'America/Argentina/Buenos_Aires')::date<(m+interval '1 month')::date;
 if b.issued_cents+p_amount>acsa_internal.acsa_rewards_budget_limit(least(proven,b.net_collected_cents),b.approved_cents,s.issuance_bps) then raise exception 'rewards_budget_exhausted';end if;
 update acsa_internal.acsa_rewards_budgets set issued_cents=issued_cents+p_amount where month_start=m;
 return m;
end $$;

-- Called by a trusted reconciliation worker after PayHub evidence. Idempotent:
-- one award per verified paid order, three milestones per directly referred student.
create or replace function public.acsa_rewards_reconcile_order(p_order uuid)
returns text language plpgsql security definer set search_path='' as $$
declare o public.acsa_tariff_orders%rowtype; d public.acsa_tariff_charges%rowtype; c public.acsa_tariff_contracts%rowtype;
 r acsa_internal.acsa_rewards_referrals%rowtype; s acsa_internal.acsa_rewards_settings%rowtype;
 l acsa_internal.acsa_rewards_lots%rowtype; amount bigint; m date; available timestamptz; used bigint;
begin
 select * into o from public.acsa_tariff_orders where id=p_order for update;
 if not found then return 'unknown_order';end if;
 select * into l from acsa_internal.acsa_rewards_lots where source_order=o.id;
 if found then
  if o.status<>'paid' or not exists(select 1 from public.acsa_tariff_payment_events where order_id=o.id and payment_id=o.paid_payment_id and status='approved' and amount_cents=o.amount_cents)
  or exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and (v.classification in ('refunded','charged_back') or (v.classification='partial_refund' and v.refunded_cents>0)))
  then
   perform acsa_internal.acsa_rewards_wallet_lock(l.owner_id);
   if l.revoked_at is null then
    update acsa_internal.acsa_rewards_lots set remaining_cents=0,revoked_at=now() where id=l.id;
    if l.issued_cents>l.remaining_cents or exists(select 1 from acsa_internal.acsa_rewards_allocations a where a.lot_id=l.id) then
     insert into acsa_internal.acsa_rewards_recovery(owner_id,order_id,reason) values(l.owner_id,o.id,'source_payment_reversed') on conflict do nothing;
    end if;
   end if;
   return 'revoked_or_review';
  end if; return 'already_recorded';
 end if;
 select * into s from acsa_internal.acsa_rewards_settings where id=1 for share;
 if not s.issuance_enabled then return 'issuance_disabled';end if;
 select * into d from public.acsa_tariff_charges where id=o.charge_id;
 select * into c from public.acsa_tariff_contracts where id=d.contract_id;
 select * into r from acsa_internal.acsa_rewards_referrals where referred_id=c.user_id and course_id=c.course_id;
 if not found or r.created_at>o.created_at or c.created_at<r.created_at or c.created_at>r.created_at+interval '30 days' or r.created_at<o.created_at-interval '15 months' then return 'not_attributed';end if;
 if exists(select 1 from public.acsa_partner_referrals where student_id=c.user_id and course_id=c.course_id) or exists(select 1 from public.acsa_partners where user_id=r.referrer_id and status='approved') then return 'partner_overlap';end if;
 if o.status<>'paid' or d.status<>'paid' or d.payment_id is distinct from o.paid_payment_id or o.paid_at is null
 or not exists(select 1 from public.acsa_tariff_payment_events where order_id=o.id and payment_id=o.paid_payment_id and status='approved' and amount_cents=o.amount_cents)
 or not exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and v.verified_charge_id=d.id and v.verified_payment_id=o.paid_payment_id and v.verified_collector_id=o.collector_id and v.classification='approved' and v.refunded_cents=0 and v.amount_cents=o.amount_cents and v.local_status='paid')
 or exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and (v.classification in ('refunded','charged_back') or (v.classification='partial_refund' and v.refunded_cents>0)))
 then return 'awaiting_verified_cash';end if;
 if c.mode='monthly' and (d.concept='registration' or (d.concept='installment' and d.sequence in (1,2))) then
  amount:=least(s.referral_step_cents,floor(o.amount_cents::numeric/10)::bigint);
 elsif c.mode='full' and d.concept='full' then
  amount:=least(s.referral_total_cents,floor(o.amount_cents::numeric/10)::bigint);
 else return 'milestone_ineligible';end if;
 perform acsa_internal.acsa_rewards_wallet_lock(r.referrer_id);
 if exists(select 1 from acsa_internal.acsa_rewards_recovery where owner_id=r.referrer_id and resolved_at is null) then return 'recovery_review';end if;
 if exists(select 1 from acsa_internal.acsa_rewards_lots where source_order=o.id) then return 'already_recorded';end if;
 select coalesce(sum(lot.issued_cents),0)::bigint into used from acsa_internal.acsa_rewards_lots lot
 join public.acsa_tariff_orders oo on oo.id=lot.source_order join public.acsa_tariff_charges dd on dd.id=oo.charge_id where dd.contract_id=c.id;
 amount:=least(amount,greatest(0,s.referral_total_cents-used));
 if amount<=0 then return 'milestone_cap';end if;
 m:=acsa_internal.acsa_rewards_take_budget(amount);
 available:=greatest(now(),o.paid_at+make_interval(days=>s.hold_days));
 insert into acsa_internal.acsa_rewards_lots(owner_id,kind,source_order,budget_month,issued_cents,remaining_cents,available_at,expires_at)
 values(r.referrer_id,'referral',o.id,m,amount,amount,available,available+interval '12 months');
 return case when available>now() then 'pending_hold' else 'available' end;
end $$;

-- Explicit service-only promotional grants, one grant per user/campaign, funded.
create or replace function public.acsa_rewards_issue_promo(p_actor uuid,p_campaign text,p_amount bigint)
returns text language plpgsql security definer set search_path='' as $$
declare m date;
begin
 if p_actor is null or p_campaign is null or p_campaign !~ '^[a-z0-9_-]{1,80}$' or p_amount is null or p_amount<=0 or p_amount>1500000 then raise exception 'invalid_promo';end if;
 perform acsa_internal.acsa_rewards_wallet_lock(p_actor);
 if exists(select 1 from acsa_internal.acsa_rewards_lots where owner_id=p_actor and campaign=p_campaign) then return 'already_recorded';end if;
 if not exists(select 1 from public.acsa_students where user_id=p_actor) then raise exception 'unknown_student';end if;
 if exists(select 1 from public.acsa_partners where user_id=p_actor and status='approved') then raise exception 'partner_overlap';end if;
 m:=acsa_internal.acsa_rewards_take_budget(p_amount);
 insert into acsa_internal.acsa_rewards_lots(owner_id,kind,campaign,budget_month,issued_cents,remaining_cents,available_at,expires_at)
 values(p_actor,'promo',p_campaign,m,p_amount,p_amount,now(),now()+interval '30 days');
 return 'available';
end $$;

-- Data for future student dashboard; no foreign IDs or partner wallet leakage.
create or replace function public.acsa_rewards_snapshot(p_actor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s acsa_internal.acsa_rewards_settings%rowtype; available bigint; pending bigint; payable bigint; recovery boolean; partner boolean;
begin
 if p_actor is null or not exists(select 1 from public.acsa_students where user_id=p_actor) then raise exception 'unknown_student';end if;
 select * into s from acsa_internal.acsa_rewards_settings where id=1;
 available:=acsa_internal.acsa_rewards_spendable(p_actor,now());
 payable:=acsa_internal.acsa_rewards_spendable(p_actor,now()+interval '24 hours');
 select coalesce(sum(remaining_cents),0)::bigint into pending from acsa_internal.acsa_rewards_lots where owner_id=p_actor and revoked_at is null and available_at>now() and expires_at>now();
 recovery:=exists(select 1 from acsa_internal.acsa_rewards_recovery where owner_id=p_actor and resolved_at is null);
 partner:=exists(select 1 from public.acsa_partners where user_id=p_actor and status='approved');
 return jsonb_build_object('currency','AC','ac_per_ars',1,'available_cents',available,'pending_cents',pending,
  'checkout_available_cents',payable,'attribution_enabled',s.attribution_enabled,'issuance_enabled',s.issuance_enabled,
  'checkout_enabled',s.checkout_enabled and not recovery and not partner,'recovery_review',recovery,'partner_overlap',partner,
  'terms_version',s.terms_version,'referral_count',(select count(*) from acsa_internal.acsa_rewards_referrals where referrer_id=p_actor),
  'effective_referral_count',(select count(distinct c.user_id) from acsa_internal.acsa_rewards_lots l join public.acsa_tariff_orders o on o.id=l.source_order join public.acsa_tariff_charges d on d.id=o.charge_id join public.acsa_tariff_contracts c on c.id=d.contract_id where l.owner_id=p_actor and l.revoked_at is null and l.available_at<=now() and o.status='paid'),
  'lots',coalesce((select jsonb_agg(jsonb_build_object('kind',kind,'remaining_cents',remaining_cents,'available_at',available_at,'expires_at',expires_at) order by expires_at) from acsa_internal.acsa_rewards_lots where owner_id=p_actor and revoked_at is null and remaining_cents>0 and expires_at>now()),'[]'::jsonb),
  'charges',coalesce((select jsonb_agg(jsonb_build_object('charge_id',d.id,'course_id',c.course_id,'concept',d.concept,'sequence',d.sequence,'gross_cents',d.amount_cents,'credit_max_cents',least(payable,acsa_internal.acsa_rewards_cap(case when d.concept='registration' then p.registration_cents else p.installment_cents end,d.amount_cents,c.mode,c.discount_percent,d.concept,c.course_id,s.redemption_bps))) order by c.course_id,d.sequence)
    from public.acsa_tariff_contracts c join public.acsa_tariff_charges d on d.contract_id=c.id join public.acsa_tariff_plans p on p.course_id=c.course_id and p.pricing_status='approved'
    where c.user_id=p_actor and d.status='pending' and not recovery and not partner and acsa_internal.acsa_rewards_cap(case when d.concept='registration' then p.registration_cents else p.installment_cents end,d.amount_cents,c.mode,c.discount_percent,d.concept,c.course_id,s.redemption_bps)>0
    and not exists(select 1 from public.acsa_tariff_orders o where o.charge_id=d.id and o.status in ('creating','checkout','paid','review'))
    and not exists(select 1 from public.acsa_tariff_charges prior where prior.contract_id=c.id and (prior.status='review' or (prior.sequence<d.sequence and prior.status<>'paid')))),'[]'::jsonb));
end $$;

create or replace function public.acsa_rewards_treasury()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('issuance_enabled',s.issuance_enabled,'checkout_enabled',s.checkout_enabled,'attribution_enabled',s.attribution_enabled,
 'issuance_bps',s.issuance_bps,'redemption_bps',s.redemption_bps,'referral_count',(select count(*) from acsa_internal.acsa_rewards_referrals),
 'issued_cents',(select coalesce(sum(issued_cents),0) from acsa_internal.acsa_rewards_lots),
 'outstanding_cents',(select coalesce(sum(remaining_cents),0) from acsa_internal.acsa_rewards_lots where revoked_at is null and expires_at>now()),
 'pending_cents',(select coalesce(sum(remaining_cents),0) from acsa_internal.acsa_rewards_lots where revoked_at is null and available_at>now() and expires_at>now()),
 'reserved_cents',(select coalesce(sum(coin_cents),0) from acsa_internal.acsa_rewards_orders where state in ('reserved','review')),
 'recovery_count',(select count(*) from acsa_internal.acsa_rewards_recovery where resolved_at is null),
 'budgets',coalesce((select jsonb_agg(to_jsonb(b) order by month_start desc) from acsa_internal.acsa_rewards_budgets b),'[]'::jsonb))
 from acsa_internal.acsa_rewards_settings s where id=1
$$;

-- Pricing template only: assets must be mapped and the separate flexible contract
-- and payment adaptation approved before access/checkout. Never grants course access.
create or replace function public.acsa_rewards_flex_preview(p_course text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('mode','flexible','currency','ARS','course_id',p.course_id,'registration_cents',p.registration_cents,
 'module_cents',p.installment_cents,'gda_cents',p.gda_cents,'discount_percent',0,'coins_allowed',false,'checkout_enabled',false,
 'reason','flexible_contract_and_content_mapping_required','min_block_cents',1000000,
 'modules',coalesce((select jsonb_agg(jsonb_build_object('unit',u.unit,'title',u.title,'blocks',jsonb_build_array(
 jsonb_build_object('sequence',1,'cents',1000000),jsonb_build_object('sequence',2,'cents',1000000),jsonb_build_object('sequence',3,'cents',1000000),
 jsonb_build_object('sequence',4,'cents',1500000),jsonb_build_object('sequence',5,'cents',1500000),jsonb_build_object('sequence',6,'cents',1500000))) order by coalesce(u.display_order,u.unit),u.unit)
 from public.acsa_course_units u where u.course_id=p.course_id and not u.archived),'[]'::jsonb))
 from public.acsa_tariff_plans p where p.course_id=p_course and p.course_id='paramedico' and p.installment_cents=7500000 and p.pricing_status='approved'
$$;

-- Service-only RPCs; edge verifies auth and never accepts a client-supplied actor.
revoke all on function public.acsa_rewards_claim(uuid,uuid,text,text),public.acsa_rewards_reconcile_order(uuid),public.acsa_rewards_issue_promo(uuid,text,bigint),public.acsa_rewards_snapshot(uuid),public.acsa_rewards_treasury(),public.acsa_rewards_flex_preview(text) from public,anon,authenticated;
grant execute on function public.acsa_rewards_claim(uuid,uuid,text,text),public.acsa_rewards_reconcile_order(uuid),public.acsa_rewards_issue_promo(uuid,text,bigint),public.acsa_rewards_snapshot(uuid),public.acsa_rewards_treasury(),public.acsa_rewards_flex_preview(text) to service_role;
revoke all on function acsa_internal.acsa_rewards_cap(bigint,bigint,text,integer,text,text,integer),acsa_internal.acsa_rewards_budget_limit(bigint,bigint,integer),acsa_internal.acsa_rewards_wallet_lock(uuid),acsa_internal.acsa_rewards_spendable(uuid,timestamptz),acsa_internal.acsa_rewards_take_budget(bigint) from public,anon,authenticated;

-- Separate, closed checkout path; no changes to existing order creation/partner RPCs.
create or replace function public.acsa_rewards_checkout_start(p_actor uuid,p_charge uuid,p_credit bigint,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s acsa_internal.acsa_rewards_settings%rowtype; c public.acsa_tariff_contracts%rowtype; d public.acsa_tariff_charges%rowtype;
 e public.acsa_enrollments%rowtype; p public.acsa_tariff_plans%rowtype; o public.acsa_tariff_orders%rowtype; x acsa_internal.acsa_rewards_orders%rowtype;
 cap bigint; remain bigint; take bigint; available bigint; l record; until_at timestamptz;
begin
 select * into s from acsa_internal.acsa_rewards_settings where id=1 for share;
 if not s.checkout_enabled then raise exception 'rewards_checkout_disabled';end if;
 if p_actor is null or p_charge is null or p_key is null or p_credit is null or p_credit<=0 then raise exception 'invalid_request';end if;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges ch on ch.contract_id=t.id where ch.id=p_charge and t.user_id=p_actor;
 if not found then raise exception 'charge_unavailable';end if;
 select * into e from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 perform acsa_internal.acsa_rewards_wallet_lock(p_actor);
 if exists(select 1 from public.acsa_partners where user_id=p_actor and status='approved')
 or exists(select 1 from acsa_internal.acsa_rewards_recovery where owner_id=p_actor and resolved_at is null) then raise exception 'wallet_review_or_partner';end if;
 select * into x from acsa_internal.acsa_rewards_orders where charge_id=d.id or (user_id=p_actor and request_key=p_key) for update;
 if found then
  if x.user_id<>p_actor or x.charge_id<>p_charge or x.request_key<>p_key or x.coin_cents<>p_credit then raise exception 'idempotency_conflict';end if;
  select * into o from public.acsa_tariff_orders where id=x.order_id;
  if x.state='reserved' and o.status='checkout' and o.expires_at>now() then
   return to_jsonb(o)||jsonb_build_object('reuse',true,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);
  end if;
  raise exception 'order_review_required';
 end if;
 if d.status<>'pending' or exists(select 1 from public.acsa_tariff_charges prior where prior.contract_id=c.id and (prior.status='review' or (prior.sequence<d.sequence and prior.status<>'paid')))
 or not ((d.concept='registration' and e.status='pending') or (d.concept='installment' and e.status in ('active','completed')))
 or exists(select 1 from public.acsa_tariff_orders z where z.charge_id=d.id and z.status in ('creating','checkout','paid','review'))
 or exists(select 1 from public.acsa_partner_coin_reservations z where z.charge_id=d.id and z.state='reserved' and z.expires_at>now())
 then raise exception 'charge_not_payable';end if;
 select * into p from public.acsa_tariff_plans where course_id=c.course_id and pricing_status='approved';
 if not found then raise exception 'price_unavailable';end if;
 cap:=acsa_internal.acsa_rewards_cap(case when d.concept='registration' then p.registration_cents else p.installment_cents end,d.amount_cents,c.mode,c.discount_percent,d.concept,c.course_id,s.redemption_bps);
 if p_credit>cap then raise exception 'reward_cap_or_discount_conflict';end if;
 until_at:=now()+interval '24 hours';
 if acsa_internal.acsa_rewards_spendable(p_actor,until_at)<p_credit then raise exception 'insufficient_coins';end if;
 insert into public.acsa_tariff_orders(charge_id,amount_cents,expires_at) values(d.id,d.amount_cents-p_credit,until_at) returning * into o;
 insert into acsa_internal.acsa_rewards_orders(order_id,user_id,charge_id,request_key,gross_cents,coin_cents,cash_cents)
 values(o.id,p_actor,d.id,p_key,d.amount_cents,p_credit,d.amount_cents-p_credit);
 remain:=p_credit;
 for l in select lot.* from acsa_internal.acsa_rewards_lots lot where owner_id=p_actor and revoked_at is null and available_at<=now() and expires_at>until_at order by expires_at,id for update loop
  select greatest(0,l.remaining_cents-coalesce(sum(a.amount_cents),0))::bigint into available
  from acsa_internal.acsa_rewards_allocations a join acsa_internal.acsa_rewards_orders rr on rr.order_id=a.order_id where a.lot_id=l.id and rr.state in ('reserved','review');
  take:=least(remain,available);
  if take>0 then insert into acsa_internal.acsa_rewards_allocations(order_id,lot_id,amount_cents) values(o.id,l.id,take);remain:=remain-take;end if;
  exit when remain=0;
 end loop;
 if remain<>0 then raise exception 'insufficient_coins';end if;
 return to_jsonb(o)||jsonb_build_object('reuse',false,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);
end $$;

-- Only the existing verified PayHub settlement dispatcher can call this.
-- Any ambiguous payment stays in manual review, with allocated Coins locked.
create or replace function acsa_internal.acsa_rewards_settle(p_order uuid,p_payment text,p_status text,p_amount bigint,p_refund bigint,p_currency text,p_collector text,p_live boolean)
returns text language plpgsql set search_path='' as $$
declare x acsa_internal.acsa_rewards_orders%rowtype; c public.acsa_tariff_contracts%rowtype; d public.acsa_tariff_charges%rowtype;
 e public.acsa_enrollments%rowtype; o public.acsa_tariff_orders%rowtype; prior uuid; allocated bigint;
begin
 if p_live is distinct from true or p_payment is null or p_payment !~ '^[0-9]+$' or p_refund is null or p_refund<0 then raise exception 'invalid_payment';end if;
 select * into x from acsa_internal.acsa_rewards_orders where order_id=p_order;
 if not found then return 'unknown_order';end if;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges ch on ch.contract_id=t.id where ch.id=x.charge_id;
 select * into e from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=x.charge_id for update;
 select * into o from public.acsa_tariff_orders where id=x.order_id for update;
 perform acsa_internal.acsa_rewards_wallet_lock(x.user_id);
 select * into x from acsa_internal.acsa_rewards_orders where order_id=p_order for update;
 if o.collector_id is null or p_collector is distinct from o.collector_id or p_currency is distinct from 'ARS' or p_amount is distinct from x.cash_cents or o.amount_cents<>x.cash_cents or d.amount_cents<>x.gross_cents or p_refund>p_amount then return 'mismatch';end if;
 insert into public.acsa_tariff_payment_events(payment_id,order_id,status,amount_cents) values(p_payment,p_order,p_status,p_amount) on conflict(payment_id) do update set status=excluded.status,updated_at=now() where acsa_tariff_payment_events.order_id=excluded.order_id;
 select order_id into prior from public.acsa_tariff_payment_events where payment_id=p_payment;
 if prior is distinct from p_order or exists(select 1 from public.acsa_payment_events where payment_id=p_payment) then raise exception 'payment_already_bound';end if;
 if p_refund>0 or p_status in ('refunded','charged_back','cancelled') then
  if o.paid_payment_id is distinct from p_payment and o.paid_payment_id is not null then return 'payment_review';end if;
  update public.acsa_tariff_orders set status='review' where id=o.id;
  update public.acsa_tariff_charges set status='review' where id=d.id;
  update acsa_internal.acsa_rewards_orders set state='review' where order_id=o.id;
  insert into acsa_internal.acsa_rewards_recovery(owner_id,order_id,reason) values(x.user_id,o.id,'mixed_payment_refund_review') on conflict do nothing;
  return 'review_refund';
 end if;
 if p_status is distinct from 'approved' then return 'not_approved';end if;
 if o.paid_payment_id=p_payment and x.state='paid' then return 'already_applied';end if;
 select coalesce(sum(amount_cents),0)::bigint into allocated from acsa_internal.acsa_rewards_allocations where order_id=o.id;
 if o.paid_payment_id is not null or o.status<>'checkout' or x.state<>'reserved' or d.status<>'pending' or allocated<>x.coin_cents
 or o.expires_at<now()
 or not ((d.concept='registration' and e.status='pending') or (d.concept='installment' and e.status in ('active','completed')))
 or exists(select 1 from acsa_internal.acsa_rewards_allocations a join acsa_internal.acsa_rewards_lots l on l.id=a.lot_id where a.order_id=o.id and (l.owner_id<>x.user_id or l.revoked_at is not null or l.remaining_cents<a.amount_cents or l.expires_at<=now()))
 then
  update public.acsa_tariff_orders set status='review' where id=o.id;
  update public.acsa_tariff_charges set status='review' where id=d.id;
  update acsa_internal.acsa_rewards_orders set state='review' where order_id=o.id;
  insert into acsa_internal.acsa_rewards_recovery(owner_id,order_id,reason) values(x.user_id,o.id,'mixed_payment_requires_review') on conflict do nothing;
  return 'review_payment';
 end if;
 update acsa_internal.acsa_rewards_lots l set remaining_cents=l.remaining_cents-a.amount_cents from acsa_internal.acsa_rewards_allocations a where a.order_id=o.id and a.lot_id=l.id;
 update acsa_internal.acsa_rewards_orders set state='paid' where order_id=o.id;
 update public.acsa_tariff_orders set status='paid',paid_payment_id=p_payment,paid_at=now() where id=o.id;
 update public.acsa_tariff_charges set status='paid',payment_id=p_payment,paid_at=now() where id=d.id;
 if d.concept='registration' then update public.acsa_enrollments set status='active' where user_id=c.user_id and course_id=c.course_id and status='pending';end if;
 return 'applied';
end $$;

-- Keep the existing Partner and standard branches byte-for-byte equivalent;
-- only orders explicitly created by Rewards enter the new settlement path.
create or replace function public.acsa_tariff_dispatch_settlement(p_order uuid,p_payment text,p_status text,p_amount bigint,p_refund bigint,p_currency text,p_collector text,p_live boolean)
returns text language plpgsql security definer set search_path='' as $$
declare result text;
begin
 if exists(select 1 from acsa_internal.acsa_rewards_orders where order_id=p_order) then
  return acsa_internal.acsa_rewards_settle(p_order,p_payment,p_status,p_amount,p_refund,p_currency,p_collector,p_live);
 end if;
 if exists(select 1 from acsa_internal.acsa_mixed_orders where order_id=p_order) then
  result:=acsa_internal.acsa_settle_mixed_order(p_order,p_payment,p_status,p_amount,p_refund,p_currency,p_collector,p_live);
  return case when result='already_refunded' then 'review_refund' else result end;
 end if;
 return public.acsa_tariff_apply_payment(p_order,p_payment,p_status,p_amount,p_currency,p_collector,p_live);
end $$;
revoke all on function public.acsa_rewards_checkout_start(uuid,uuid,bigint,uuid),public.acsa_tariff_dispatch_settlement(uuid,text,text,bigint,bigint,text,text,boolean) from public,anon,authenticated;
grant execute on function public.acsa_rewards_checkout_start(uuid,uuid,bigint,uuid),public.acsa_tariff_dispatch_settlement(uuid,text,text,bigint,bigint,text,text,boolean) to service_role;
revoke all on function acsa_internal.acsa_rewards_settle(uuid,text,text,bigint,bigint,text,text,boolean) from public,anon,authenticated;
