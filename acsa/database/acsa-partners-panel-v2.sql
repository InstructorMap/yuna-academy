begin;
create table public.acsa_partner_referrals (
 id uuid primary key default gen_random_uuid(),
 partner_id uuid not null references public.acsa_partners(id) on delete restrict,
 student_id uuid not null,
 course_id text not null,
 tier_code text not null references public.acsa_partner_tiers(code),
 registration_bps integer not null check(registration_bps between 0 and 3500),
 installment_bps integer not null check(installment_bps between 0 and 1000),
 created_at timestamptz not null default now(),
 unique(student_id,course_id),
 foreign key(student_id,course_id) references public.acsa_enrollments(user_id,course_id) on delete restrict
);
create index acsa_partner_referrals_partner_idx on public.acsa_partner_referrals(partner_id,created_at);
alter table public.acsa_partner_referrals enable row level security;
revoke all on public.acsa_partner_referrals from public,anon,authenticated,service_role;
grant select,insert on public.acsa_partner_referrals to service_role;
grant insert on public.acsa_partners to service_role;
grant update(status) on public.acsa_partners to service_role;
-- Server-only RPCs; identity is verified by Edge using auth/v1/user. No direct client access.
create function public.acsa_partner_register(p_actor uuid,p_terms text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.acsa_partners%rowtype;v text;
begin
 select terms_version into v from public.acsa_partner_program where id=1;
 if p_actor is null or p_terms is distinct from v then raise exception 'terms'; end if;
 insert into public.acsa_partners(user_id,code,accepted_terms_version)
 values(p_actor,substr(upper(replace(gen_random_uuid()::text,'-','')),1,16),p_terms)
 on conflict(user_id) do nothing;
 select * into a from public.acsa_partners where user_id=p_actor;
 return jsonb_build_object('code',a.code,'status',a.status,'tier',a.tier_code);
end $$;
create function public.acsa_partner_enroll(p_actor uuid,p_course text,p_code text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.acsa_partners%rowtype;t public.acsa_partner_tiers%rowtype; n int;
begin
 if p_actor is null or p_course is null or p_code is null or p_code !~ '^[A-Z0-9]{8,24}$' then raise exception 'invalid_referral';end if;
 if not exists(select 1 from public.acsa_students where user_id=p_actor) or not exists(select 1 from public.acsa_courses where id=p_course and published) then raise exception 'profile_or_course';end if;
 select * into a from public.acsa_partners where code=p_code and status='approved' for share;
 if not found or a.user_id=p_actor then raise exception 'invalid_referral';end if;
 select * into t from public.acsa_partner_tiers where code=a.tier_code;
 insert into public.acsa_enrollments(user_id,course_id,status) values(p_actor,p_course,'pending') on conflict(user_id,course_id) do nothing;
 get diagnostics n=row_count;
 if n=0 then return jsonb_build_object('state','already_requested');end if;
 insert into public.acsa_partner_referrals(partner_id,student_id,course_id,tier_code,registration_bps,installment_bps)
 values(a.id,p_actor,p_course,t.code,t.registration_bps,t.installment_bps);
 return jsonb_build_object('state','requested');
end $$;
create function public.acsa_partner_review(p_actor uuid,p_code text,p_status text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare n int;
begin
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 if p_status is null or p_status not in ('approved','suspended') then raise exception 'invalid_status';end if;
 update public.acsa_partners set status=p_status where code=p_code and user_id<>p_actor and status<>p_status;
 get diagnostics n=row_count;
 return jsonb_build_object('changed',n);
end $$;
create function public.acsa_partner_dashboard(p_actor uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare a public.acsa_partners%rowtype;t public.acsa_partner_tiers%rowtype; stats jsonb; balances jsonb; trend jsonb; admin boolean;
begin
 if p_actor is null then raise exception 'auth';end if;
 select exists(select 1 from public.acsa_admins where user_id=p_actor) into admin;
 select * into a from public.acsa_partners where user_id=p_actor;
 if not found then return jsonb_build_object('partner',null,'admin',admin);end if;
 select * into t from public.acsa_partner_tiers where code=a.tier_code;
 -- A sale is counted only with an approved, matching payment event and paid registration/full charge.
 with r as (
 select r.*,e.status as enrollment_status,exists(select 1 from public.acsa_tariff_contracts c join public.acsa_tariff_charges d on d.contract_id=c.id join public.acsa_tariff_orders o on o.charge_id=d.id join public.acsa_tariff_payment_events pe on pe.order_id=o.id and pe.payment_id=o.paid_payment_id where c.user_id=r.student_id and c.course_id=r.course_id and d.concept in ('registration','full') and d.status='paid' and o.status='paid' and pe.status='approved' and pe.amount_cents=o.amount_cents and o.amount_cents=d.amount_cents and d.payment_id=pe.payment_id) as paid
 from public.acsa_partner_referrals r join public.acsa_enrollments e on e.user_id=r.student_id and e.course_id=r.course_id where r.partner_id=a.id)
 select jsonb_build_object('requests',count(*),'active',count(*) filter(where enrollment_status in ('active','completed')),'paid',count(*) filter(where paid),'paid_90',count(*) filter(where paid and created_at>=now()-interval '90 days')) into stats from r;
 select coalesce(jsonb_object_agg(bucket,total),'{}'::jsonb) into balances from (select bucket,sum(amount) total from public.acsa_partner_ledger where partner_id=a.id group by bucket) b;
 select coalesce(jsonb_agg(jsonb_build_object('date',metric_day,'requests',n) order by metric_day),'[]'::jsonb) into trend from (select to_char(created_at at time zone 'America/Argentina/Buenos_Aires','YYYY-MM-DD') as metric_day,count(*) n from public.acsa_partner_referrals where partner_id=a.id and created_at>=now()-interval '30 days' group by 1) q;
 return jsonb_build_object('admin',admin,'partner',jsonb_build_object('code',a.code,'status',a.status,'tier',a.tier_code,'registration_bps',t.registration_bps,'installment_bps',t.installment_bps),'metrics',stats,'balances',balances,'trend',trend,'operations_enabled',false);
end $$;
create function public.acsa_partner_admin_list(p_actor uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 return (select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select code,status,tier_code,created_at from public.acsa_partners order by created_at desc limit 200) x);
end $$;
revoke all on function public.acsa_partner_register(uuid,text),public.acsa_partner_enroll(uuid,text,text),public.acsa_partner_review(uuid,text,text),public.acsa_partner_dashboard(uuid),public.acsa_partner_admin_list(uuid) from public,anon,authenticated,service_role;
grant execute on function public.acsa_partner_register(uuid,text),public.acsa_partner_enroll(uuid,text,text),public.acsa_partner_review(uuid,text,text),public.acsa_partner_dashboard(uuid),public.acsa_partner_admin_list(uuid) to service_role;
do $$ begin if has_function_privilege('authenticated','public.acsa_partner_enroll(uuid,text,text)','EXECUTE') or has_table_privilege('authenticated','public.acsa_partner_referrals','SELECT') or has_table_privilege('service_role','public.acsa_partner_ledger','INSERT') then raise exception 'permission leak';end if;end $$;
commit;