create extension if not exists pg_cron;
create table acsa_internal.iris_links(
 ref_hash text primary key check(length(ref_hash)=64),
 student uuid not null references auth.users(id) on delete cascade,
 course text not null references public.acsa_courses(id),
 inquiry_at timestamptz not null, linked_at timestamptz not null default now(),
 expires_at timestamptz not null, unique(student,course));
alter table acsa_internal.iris_links enable row level security;
revoke all on acsa_internal.iris_links from public,anon,authenticated;
select cron.schedule('acsa-iris-expiry','20 * * * *',$job$delete from acsa_internal.iris_links where expires_at<=now()$job$);
create function public.acsa_iris_link(p_op text,p_ref text,p_user uuid,p_course text,p_created timestamptz,p_expires timestamptz)
returns text language plpgsql security definer set search_path='' as $$
declare h text:=encode(sha256(convert_to(p_ref,'UTF8')),'hex');
begin
 if p_ref is null or p_ref !~ '^[a-f0-9]{64}$' then return 'invalid';end if;
 if p_op='withdraw' then delete from acsa_internal.iris_links where ref_hash=h;return 'removed';end if;
 if p_op is distinct from 'link' or p_created is null or p_expires is null or p_created>now() or p_expires<=now() or p_expires>p_created+interval '7 days 1 minute' or not exists(select from auth.users where id=p_user and email_confirmed_at is not null and not is_anonymous) or not exists(select from public.acsa_courses where id=p_course and published) then return 'invalid';end if;
 if exists(select from public.acsa_enrollments where user_id=p_user and course_id=p_course and requested_at<=p_created) or exists(select from public.acsa_tariff_contracts where user_id=p_user and course_id=p_course and created_at<=p_created) then return 'prior';end if;
 delete from acsa_internal.iris_links where student=p_user and course=p_course and expires_at<=now();
 insert into acsa_internal.iris_links(ref_hash,student,course,inquiry_at,expires_at) values(h,p_user,p_course,p_created,p_expires) on conflict do nothing;
 if exists(select from acsa_internal.iris_links where ref_hash=h and student=p_user and course=p_course) then return 'linked';end if;
 return 'duplicate';
end $$;
revoke all on function public.acsa_iris_link(text,text,uuid,text,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.acsa_iris_link(text,text,uuid,text,timestamptz,timestamptz) to service_role;
create view acsa_internal.iris_funnel_v1 with (security_invoker=true) as
with paid as (
select c.user_id,c.course_id,c.created_at,min(d.paid_at) paid_at
from public.acsa_tariff_contracts c
join public.acsa_tariff_charges d on d.contract_id=c.id and d.concept in ('registration','full') and d.status='paid'
join public.acsa_tariff_orders o on o.charge_id=d.id and o.status='paid' and o.paid_payment_id=d.payment_id and o.amount_cents=d.amount_cents
join public.acsa_tariff_payment_events ev on ev.order_id=o.id and ev.payment_id=d.payment_id and ev.status='approved' and ev.amount_cents=d.amount_cents
where d.paid_at>=now()-interval '7 days' and d.paid_at<=now()
group by c.user_id,c.course_id,c.created_at
), cohort as (
select e.course_id,e.user_id,e.status,e.requested_at,
exists(select from paid p where p.user_id=e.user_id and p.course_id=e.course_id and p.paid_at>=e.requested_at) paid,
exists(select from public.acsa_tariff_contracts c where c.user_id=e.user_id and c.course_id=e.course_id and c.created_at>=e.requested_at) contracted
from public.acsa_enrollments e where requested_at between now()-interval '7 days' and now()
)
select c.id as course,
(select count(*) from cohort e where e.course_id=c.id) requests,
(select count(*) from cohort e where e.course_id=c.id and e.paid) first_paid,
count(l.ref_hash) linked,
count(e.user_id) applied,
count(e.user_id) filter(where e.contracted) contracts,
count(e.user_id) filter(where e.paid and e.contracted) paid,
count(e.user_id) filter(where e.status in ('active','completed')) activated
from public.acsa_courses c left join acsa_internal.iris_links l on l.course=c.id and l.expires_at>now() and l.inquiry_at>=now()-interval '7 days'
left join cohort e on e.user_id=l.student and e.course_id=l.course and e.requested_at>l.inquiry_at
where c.published group by c.id;
revoke all on acsa_internal.iris_funnel_v1 from public,anon,authenticated;