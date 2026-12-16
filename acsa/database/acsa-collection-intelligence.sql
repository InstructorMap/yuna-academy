-- ACSA collection intelligence, read-only; no automatic money movements.
create or replace view acsa_internal.acsa_collection_risk as
with activity as (
 select user_id,course_id,max(at) last_activity from (
 select user_id,course_id,updated_at at from public.acsa_student_progress
 union all select user_id,course_id,created_at from public.acsa_practice_attempts
 union all select s.user_id,t.course_id,s.submitted_at from public.acsa_learning_submissions s join public.acsa_learning_tasks t on t.id=s.task_id
 ) x group by user_id,course_id
), rows as (
 select e.user_id,e.course_id,c.id contract_id,e.status,
 greatest(e.requested_at,coalesce(a.last_activity,e.requested_at),coalesce(r.paid_at,e.requested_at)) last_recorded_activity,
 exists(select 1 from acsa_internal.acsa_monthly_schedule(c.id,(now() at time zone 'America/Argentina/Buenos_Aires')::date) s where s.financial_state='suspended') overdue,
 exists(select 1 from acsa_internal.acsa_monthly_schedule(c.id,(now() at time zone 'America/Argentina/Buenos_Aires')::date) s where s.financial_state='grace') in_grace
 from public.acsa_enrollments e join public.acsa_tariff_contracts c on c.user_id=e.user_id and c.course_id=e.course_id
 left join activity a on a.user_id=e.user_id and a.course_id=e.course_id
 left join lateral (select max(paid_at) paid_at from public.acsa_tariff_charges where contract_id=c.id and concept in ('registration','full') and status='paid') r on true
 where e.status='active' and not exists(select 1 from public.acsa_admins z where z.user_id=e.user_id)
 and not exists(select 1 from public.acsa_staff_roles z where z.user_id=e.user_id and z.active)
 and not exists(select 1 from public.acsa_instructor_assignments z where z.user_id=e.user_id and z.course_id=e.course_id and z.active)
)
select *, last_recorded_activity<=now()-interval '14 days' as inactive_14d from rows;
revoke all on acsa_internal.acsa_collection_risk from public,anon,authenticated;

create or replace function acsa_internal.acsa_collection_metrics()
returns jsonb language sql stable set search_path='' as $$
with schedules as (
 select c.id contract_id,s.* from public.acsa_tariff_contracts c cross join lateral acsa_internal.acsa_monthly_schedule(c.id,(now() at time zone 'America/Argentina/Buenos_Aires')::date) s
), verified as (
 select d.id,d.amount_cents,d.concept from public.acsa_tariff_charges d
 join public.acsa_tariff_orders o on o.charge_id=d.id and o.paid_payment_id=d.payment_id
 join public.acsa_tariff_payment_events v on v.order_id=o.id and v.payment_id=d.payment_id
 where d.status='paid' and o.status='paid' and v.status='approved' and o.currency='ARS' and o.collector_id is not null and o.amount_cents=d.amount_cents and v.amount_cents=d.amount_cents
), risk as (select * from acsa_internal.acsa_collection_risk)
select jsonb_build_object(
 'collection_due_soon_charges',(select count(*) from schedules where financial_state='due_soon'),
 'collection_grace_charges',(select count(*) from schedules where financial_state='grace'),
 'collection_suspended_contracts',(select count(distinct contract_id) from schedules where financial_state='suspended'),
 'collection_overdue_cents',(select coalesce(sum(amount_cents),0) from schedules where charge_status<>'paid' and due_date<(now() at time zone 'America/Argentina/Buenos_Aires')::date),
 'collection_pending_payment_charges',(select count(distinct d.id) from public.acsa_tariff_charges d join public.acsa_tariff_orders o on o.charge_id=d.id join public.acsa_tariff_payment_events v on v.order_id=o.id where d.status<>'paid' and v.status in ('pending','in_process','authorized','in_mediation')),
 'collection_verified_charges',(select count(*) from verified),
 'collection_verified_cents',(select coalesce(sum(amount_cents),0) from verified),
 'collection_inactive_14d_enrollments',(select count(*) from risk where inactive_14d),
 'collection_risk_enrollments',(select count(*) from risk where inactive_14d or overdue or in_grace),
 'collection_open_checkout_orders',(select count(*) from public.acsa_tariff_orders where status='checkout' and expires_at>now()),
 'collection_expired_checkout_orders',(select count(*) from public.acsa_tariff_orders where status='checkout' and expires_at<=now()),
 'collection_partner_operations_enabled',(select case when operations_enabled then 1 else 0 end from public.acsa_partner_program where id=1)
)
$$;
revoke all on function acsa_internal.acsa_collection_metrics() from public,anon,authenticated;
create or replace function public.acsa_collection_admin()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_admins where user_id=auth.uid()) then raise exception 'admin_required';end if;
 return jsonb_build_object('metrics',acsa_internal.acsa_collection_metrics(),'risk',coalesce((select jsonb_agg(to_jsonb(r)) from (select coalesce(s.display_name,'Alumno') student,k.title course,v.last_recorded_activity,v.inactive_14d,v.overdue,v.in_grace from acsa_internal.acsa_collection_risk v join public.acsa_courses k on k.id=v.course_id left join public.acsa_students s on s.user_id=v.user_id where v.inactive_14d or v.overdue or v.in_grace order by v.overdue desc,v.last_recorded_activity limit 100) r),'[]'::jsonb));
end $$;
revoke all on function public.acsa_collection_admin() from public,anon;
grant execute on function public.acsa_collection_admin() to authenticated;
