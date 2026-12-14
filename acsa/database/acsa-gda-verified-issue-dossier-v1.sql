begin;
-- Private, immutable-by-client academic and payment snapshot for future GDA issuance.
create table public.acsa_gda_issue_snapshots (
 package_id uuid primary key references public.acsa_gda_packages(id),
 certificate_id uuid not null references public.acsa_certificates(id),
 contract_id uuid not null references public.acsa_tariff_contracts(id),
 approved_by uuid not null references auth.users(id),
 academic_evidence jsonb not null check(jsonb_typeof(academic_evidence)='array'),
 payment_evidence jsonb not null check(jsonb_typeof(payment_evidence)='array'),
 created_at timestamptz not null default now()
);
alter table public.acsa_gda_issue_snapshots enable row level security;
revoke all on public.acsa_gda_issue_snapshots from public,anon,authenticated;
grant select,insert on public.acsa_gda_issue_snapshots to service_role;
-- Require actual approved payment events for every exact obligation, not just a paid flag.
create function public.acsa_gda_finance_confirmed(p_contract uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select coalesce((select
 c.currency='ARS'
 and count(d.id)=case when c.mode='full' then 1 else c.installment_count+2 end
 and coalesce(sum(d.amount_cents),0)=c.total_cents
 and count(d.id) filter(where
 ((c.mode='full' and d.sequence=0 and d.concept='full' and d.amount_cents=c.total_cents)
 or (c.mode='monthly' and ((d.sequence=0 and d.concept='registration' and d.amount_cents=c.registration_cents)
 or (d.sequence between 1 and c.installment_count and d.concept='installment' and d.amount_cents=c.installment_cents)
 or (d.sequence=c.installment_count+1 and d.concept='gda' and d.amount_cents=c.gda_cents))))
 and d.status='paid' and d.paid_at is not null and exists(
 select 1 from public.acsa_tariff_orders o join public.acsa_tariff_payment_events v on v.order_id=o.id and v.payment_id=o.paid_payment_id
 where o.charge_id=d.id and o.status='paid' and o.currency='ARS' and o.amount_cents=d.amount_cents and o.paid_payment_id=d.payment_id
 and o.paid_at is not null and nullif(btrim(o.collector_id),'') is not null
 and v.status='approved' and v.amount_cents=d.amount_cents
 ))=count(d.id)
 from public.acsa_tariff_contracts c left join public.acsa_tariff_charges d on d.contract_id=c.id
 where c.id=p_contract group by c.id),false)
$$;
revoke all on function public.acsa_gda_finance_confirmed(uuid) from public,anon,authenticated;
grant execute on function public.acsa_gda_finance_confirmed(uuid) to service_role;
-- Prepare a non-writing, service-only dossier. No approval threshold or grades are invented.
create function public.acsa_gda_issue_check(p_user uuid,p_course text,p_admin uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare e public.acsa_enrollments%rowtype;c public.acsa_certificates%rowtype;t public.acsa_tariff_contracts%rowtype;
 academic boolean:=false;financial boolean:=false;photo boolean:=false;signatures boolean:=false;units jsonb;unit_count int;unassigned int;missing int;
begin
 if not exists(select 1 from public.acsa_admins a where a.user_id=p_admin) then raise exception 'admin_required';end if;
 select * into e from public.acsa_enrollments where user_id=p_user and course_id=p_course;
 select * into c from public.acsa_certificates where user_id=p_user and course_id=p_course and revoked_at is null;
 academic:=coalesce(e.status='completed' and c.id is not null,false);
 select * into t from public.acsa_tariff_contracts where user_id=p_user and course_id=p_course;
 if t.id is not null then financial:=public.acsa_gda_finance_confirmed(t.id);end if;
 photo:=exists(select 1 from storage.objects where bucket_id='acsa-gda-photos' and name=p_user::text||'/photo.jpg');
 signatures:=(select count(*)=2 from storage.objects where bucket_id='acsa-gda-signatures' and name in ('academic.png','general.png'));
 select coalesce(jsonb_agg(jsonb_build_object('unit',u.unit,'title',u.title,'activities',coalesce((select jsonb_agg(jsonb_build_object('task_id',a.id,'title',a.title,'grade',r.grade,'reviewed_at',r.reviewed_at) order by a.id) from public.acsa_learning_tasks a left join public.acsa_learning_reviews r on r.task_id=a.id and r.user_id=p_user where a.course_id=u.course_id and a.unit=u.unit and a.published),'[]'::jsonb)) order by u.display_order,u.unit),'[]'::jsonb),count(*) into units,unit_count from public.acsa_course_units u where u.course_id=p_course and not u.archived;
 select count(*) into unassigned from public.acsa_learning_tasks a where a.course_id=p_course and a.published and not exists(select 1 from public.acsa_course_units u where u.course_id=a.course_id and u.unit=a.unit and not u.archived);
 select count(*) into missing from jsonb_array_elements(units) u where jsonb_array_length(u->'activities')=0 or exists(select 1 from jsonb_array_elements(u->'activities') a where a->>'grade' is null);
 return jsonb_build_object('enrollment_exists',e.user_id is not null,'academic_ok',academic,'finance_confirmed',financial,'photo_available',photo,'signatures_available',signatures,'unit_count',unit_count,'unassigned_tasks',unassigned,'modules_missing_evidence',missing,'certificate_id',c.id,'contract_id',t.id,'academic_evidence',units,'evidence_complete',unit_count>0 and missing=0 and unassigned=0,'issuance_enabled',false);
end $$;
revoke all on function public.acsa_gda_issue_check(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.acsa_gda_issue_check(uuid,text,uuid) to service_role;
commit;