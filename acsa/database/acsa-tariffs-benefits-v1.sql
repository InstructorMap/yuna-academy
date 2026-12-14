begin;
create table public.acsa_tariff_plans (
 course_id text primary key references public.acsa_courses(id),
 registration_cents bigint not null check(registration_cents between 100 and 1000000000 and registration_cents%5=0),
 installment_cents bigint not null check(installment_cents between 100 and 1000000000 and installment_cents%5=0),
 installment_count int not null check(installment_count between 1 and 36),
 gda_cents bigint not null check(gda_cents between 100 and 1000000000 and gda_cents%5=0),
 discount_percent int not null default 20 check(discount_percent=20),
 pricing_status text not null default 'proposal' check(pricing_status in ('proposal','approved')),
 updated_at timestamptz not null default now(),
 check(course_id<>'paramedico' or least(registration_cents,installment_cents,gda_cents)>=7500000)
);
create table public.acsa_benefit_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 course_id text not null references public.acsa_tariff_plans(course_id),
 kind text not null check(kind in ('primera_linea','estudiante','grupo','referido','convenio','egresado','fundadores')),
 reference text not null default '' check(char_length(reference)<=160),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by uuid references auth.users(id),
 foreign key(user_id,course_id) references public.acsa_enrollments(user_id,course_id),
 unique(user_id,course_id,kind),
 check((status='pending' and reviewed_at is null and reviewed_by is null) or (status<>'pending' and reviewed_at is not null and reviewed_by is not null))
);
create table public.acsa_referral_codes (
 user_id uuid primary key references public.acsa_students(user_id),
 code uuid not null unique default gen_random_uuid(),
 created_at timestamptz not null default now()
);
alter table public.acsa_tariff_plans enable row level security;
alter table public.acsa_benefit_requests enable row level security;
alter table public.acsa_referral_codes enable row level security;
revoke all on public.acsa_tariff_plans,public.acsa_benefit_requests,public.acsa_referral_codes from public,anon,authenticated;
grant all on public.acsa_tariff_plans,public.acsa_benefit_requests,public.acsa_referral_codes to service_role;
grant select on public.acsa_tariff_plans,public.acsa_benefit_requests,public.acsa_referral_codes to authenticated;
grant update(registration_cents,installment_cents,installment_count,gda_cents,pricing_status,updated_at) on public.acsa_tariff_plans to authenticated;
grant insert(user_id,course_id,kind,reference) on public.acsa_benefit_requests to authenticated;
grant update(status,reviewed_at,reviewed_by) on public.acsa_benefit_requests to authenticated;
grant insert(user_id) on public.acsa_referral_codes to authenticated;
create policy acsa_tariff_read on public.acsa_tariff_plans for select to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and (pricing_status='approved' or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_tariff_admin_edit on public.acsa_tariff_plans for update to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())));
create policy acsa_benefit_read on public.acsa_benefit_requests for select to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and (user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_benefit_request on public.acsa_benefit_requests for insert to authenticated with check (user_id=(select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and status='pending' and reviewed_at is null and reviewed_by is null and exists(select 1 from public.acsa_tariff_plans p where p.course_id=acsa_benefit_requests.course_id and p.pricing_status='approved'));
create policy acsa_benefit_review on public.acsa_benefit_requests for update to authenticated using (status='pending' and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) with check (status in ('approved','rejected') and reviewed_by=(select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())));
create policy acsa_referral_read on public.acsa_referral_codes for select to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and (user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_referral_create on public.acsa_referral_codes for insert to authenticated with check(user_id=(select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
-- Prices in integer centavos; no activation of legacy checkout. Non-approved values are drafts.
insert into public.acsa_tariff_plans(course_id,registration_cents,installment_cents,installment_count,gda_cents,pricing_status)
values ('paramedico',7500000,7500000,12,7500000,'approved'),
('tecc',8500000,8500000,6,7500000,'proposal'),('deportivo',7500000,7500000,6,7500000,'proposal'),('roe',5000000,5000000,6,5000000,'proposal'),
('rcp',2500000,5000000,1,2500000,'proposal'),('pap',2500000,5000000,1,2500000,'proposal'),
('pru',3000000,6500000,1,3000000,'proposal'),('geriatria',3000000,6000000,1,3000000,'proposal'),
('obstetricia',3000000,6500000,1,3000000,'proposal'),('imv',3000000,6500000,1,3000000,'proposal'),
('rescate',3000000,6500000,1,3000000,'proposal'),('trauma',4000000,7500000,2,4000000,'proposal'),
('pediatria',4000000,7500000,2,4000000,'proposal'),('sva',4000000,8500000,2,4000000,'proposal'),
('instructor',4000000,7500000,2,4000000,'proposal'),('ciencias',4000000,6500000,3,4000000,'proposal');
-- Quote calculator: invoker respects plan and benefit RLS. No client-supplied prices.
create function public.acsa_tariff_quote(p_course text,p_mode text) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare p public.acsa_tariff_plans%rowtype; discounted boolean; factor int; 
begin
 if p_mode not in ('monthly','full') or p_mode is null then raise exception 'invalid_mode'; end if;
 select * into p from public.acsa_tariff_plans where course_id=p_course;
 if not found then raise exception 'tariff_unavailable';end if;
 discounted:=p_mode='full' or exists(select 1 from public.acsa_benefit_requests b where b.user_id=(select auth.uid()) and b.course_id=p_course and b.status='approved');
 factor:=case when discounted then 80 else 100 end;
 return jsonb_build_object('course_id',p_course,'mode',p_mode,'pricing_status',p.pricing_status,'discount_percent',100-factor,'registration_cents',p.registration_cents*factor/100,'installment_cents',p.installment_cents*factor/100,'installment_count',p.installment_count,'gda_cents',p.gda_cents*factor/100,'total_cents',(p.registration_cents+p.installment_cents*p.installment_count+p.gda_cents)*factor/100,'currency','ARS','checkout_enabled',false);
end $$;
revoke all on function public.acsa_tariff_quote(text,text) from public,anon,authenticated;
grant execute on function public.acsa_tariff_quote(text,text) to authenticated,service_role;
commit;