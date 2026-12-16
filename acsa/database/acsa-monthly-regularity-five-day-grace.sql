-- Local calendar; five full calendar days after due date; no change to academic enrollment status.
create table acsa_internal.acsa_financial_extensions (
 id uuid primary key default gen_random_uuid(),
 charge_id uuid not null references public.acsa_tariff_charges(id),
 grace_until date not null,
 reason text not null check(char_length(trim(reason)) between 10 and 500),
 actor uuid not null,
 created_at timestamptz not null default now()
);
alter table acsa_internal.acsa_financial_extensions enable row level security;
revoke all on acsa_internal.acsa_financial_extensions from public,anon,authenticated;
create index acsa_financial_extensions_charge_idx on acsa_internal.acsa_financial_extensions(charge_id,grace_until);
create or replace function acsa_internal.acsa_monthly_schedule(p_contract uuid,p_today date)
returns table(charge_id uuid,sequence integer,amount_cents bigint,due_date date,grace_until date,payment_pending boolean,charge_status text,financial_state text)
language sql stable security definer set search_path='' as $$
with base as (
 select d.id,d.sequence,d.amount_cents,d.status,
 ((r.paid_at at time zone 'America/Argentina/Buenos_Aires')::date + make_interval(months=>d.sequence-1))::date as due,
 exists(select 1 from public.acsa_tariff_orders o join public.acsa_tariff_payment_events e on e.order_id=o.id where o.charge_id=d.id and e.status in ('pending','in_process','authorized','in_mediation')) as processing
 from public.acsa_tariff_contracts c
 join public.acsa_tariff_charges r on r.contract_id=c.id and r.concept='registration' and r.status='paid'
 join public.acsa_tariff_charges d on d.contract_id=c.id and d.concept='installment'
 where c.id=p_contract and c.mode='monthly'
), deadlines as (
 select b.*,greatest(b.due+5,coalesce((select max(x.grace_until) from acsa_internal.acsa_financial_extensions x where x.charge_id=b.id),b.due+5)) as deadline from base b
)
select id,sequence,amount_cents,due,deadline,processing,status,
 case when status='paid' then 'paid' when p_today>deadline then 'suspended' when p_today>due then 'grace' when p_today>=due-5 then 'due_soon' else 'regular' end
from deadlines order by sequence
$$;
revoke all on function acsa_internal.acsa_monthly_schedule(uuid,date) from public,anon,authenticated;
create or replace function acsa_internal.acsa_contract_overdue(p_contract uuid)
returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from acsa_internal.acsa_monthly_schedule(p_contract,(now() at time zone 'America/Argentina/Buenos_Aires')::date) where financial_state='suspended')
$$;
revoke all on function acsa_internal.acsa_contract_overdue(uuid) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION acsa_internal.acsa_financial_unit_allowed(p_course text, p_unit integer)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); c public.acsa_tariff_contracts%rowtype; r integer; n integer; required integer;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then return false; end if;
 if exists(select 1 from public.acsa_admins where user_id=uid) or exists(select 1 from public.acsa_staff_roles where user_id=uid and role='director' and active) or exists(select 1 from public.acsa_instructor_assignments where user_id=uid and course_id=p_course and active) then return true; end if;
 if not exists(select 1 from public.acsa_enrollments where user_id=uid and course_id=p_course and status in ('active','completed')) then return false; end if;
 select * into c from public.acsa_tariff_contracts where user_id=uid and course_id=p_course;
 if not found then return true; end if; -- grandfather authorized non-contract enrollment
 if c.mode='full' then return exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and concept='full' and status='paid'); end if;
 if c.mode<>'monthly' or c.installment_count<1 or not exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and concept='registration' and status='paid') then return false; end if;
 if acsa_internal.acsa_contract_overdue(c.id) then return false;end if;
 select count(*)::integer into n from public.acsa_course_units where course_id=p_course and not archived;
 if p_unit is null then required:=c.installment_count;
 else
 select pos into r from (select unit,row_number() over(order by coalesce(display_order,unit),unit)::integer pos from public.acsa_course_units where course_id=p_course and not archived) z where z.unit=p_unit;
 if r is null or n<1 then return false;end if;
 required:=case when n=1 then c.installment_count when n<c.installment_count then 1+((r-1)*(c.installment_count-1))/(n-1) else (r*c.installment_count+n-1)/n end;
 end if;
 return (select count(*) from public.acsa_tariff_charges where contract_id=c.id and concept='installment' and sequence between 1 and required and status='paid')=required;
end $function$
;
CREATE OR REPLACE FUNCTION public.acsa_tariff_begin_order(p_user uuid, p_charge uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c public.acsa_tariff_contracts%rowtype;d public.acsa_tariff_charges%rowtype;o public.acsa_tariff_orders%rowtype;e public.acsa_enrollments%rowtype;
begin
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=p_charge and t.user_id=p_user;
 if not found then raise exception 'charge_unavailable';end if;
 select * into e from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 if exists(select 1 from public.acsa_tariff_orders z join public.acsa_tariff_payment_events v on v.order_id=z.id where z.charge_id=d.id and v.status in ('pending','in_process','authorized','in_mediation')) then raise exception 'payment_pending_verification';end if;
 -- Same contract/charge locks as the reservation. Until a net-settlement route
 -- is approved, an active reservation must not coexist with a gross checkout.
 if exists(select 1 from public.acsa_partner_coin_reservations where charge_id=d.id and state='reserved' and expires_at>clock_timestamp()) then raise exception 'coin_reservation_requires_review';end if;
 if d.status<>'pending' or exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) then raise exception 'charge_not_payable';end if;
 if (d.concept in ('registration','full') and e.status<>'pending') or (d.concept='installment' and e.status not in ('active','completed')) or (d.concept='gda' and e.status<>'completed') then raise exception 'academic_status';end if;
 select * into o from public.acsa_tariff_orders where charge_id=d.id and status in ('creating','checkout','paid','review') for update;
 if found then if o.status='checkout' and o.expires_at>now() then return to_jsonb(o)||jsonb_build_object('reuse',true,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);end if;raise exception 'order_review_required';end if;
 insert into public.acsa_tariff_orders(charge_id,amount_cents) values(d.id,d.amount_cents) returning * into o;
 return to_jsonb(o)||jsonb_build_object('reuse',false,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);
end $function$
;
create or replace function public.acsa_my_financial_schedule()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('course_id',c.course_id,'mode',c.mode,'suspended',acsa_internal.acsa_contract_overdue(c.id),'charges',coalesce((select jsonb_agg(to_jsonb(s) order by s.sequence) from acsa_internal.acsa_monthly_schedule(c.id,(now() at time zone 'America/Argentina/Buenos_Aires')::date) s),'[]'::jsonb),'pending_charge_ids',coalesce((select jsonb_agg(d.id) from public.acsa_tariff_charges d where d.contract_id=c.id and d.status<>'paid' and exists(select 1 from public.acsa_tariff_orders o join public.acsa_tariff_payment_events v on v.order_id=o.id where o.charge_id=d.id and v.status in ('pending','in_process','authorized','in_mediation'))),'[]'::jsonb)) order by c.course_id),'[]'::jsonb)
 from public.acsa_tariff_contracts c where auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and c.user_id=auth.uid()
$$;
revoke all on function public.acsa_my_financial_schedule() from public,anon;
grant execute on function public.acsa_my_financial_schedule() to authenticated;
create or replace function public.acsa_financial_admin_snapshot()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_admins where user_id=auth.uid()) then raise exception 'admin_required';end if;
 return (with rows as (
  select c.course_id,c.id contract_id,coalesce(st.display_name,'Alumno') student,s.* from public.acsa_tariff_contracts c left join public.acsa_students st on st.user_id=c.user_id cross join lateral acsa_internal.acsa_monthly_schedule(c.id,today) s where s.charge_status<>'paid'
 ), counts as (select count(distinct contract_id) filter(where financial_state='suspended') suspended,count(distinct contract_id) filter(where financial_state='grace') grace,count(distinct contract_id) filter(where financial_state='due_soon') due_soon,coalesce(sum(amount_cents) filter(where due_date<today),0) overdue_cents,count(*) total_rows from rows)
 select jsonb_build_object('summary',to_jsonb(counts),'rows',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from rows order by due_date,course_id,sequence limit 250) r),'[]'::jsonb)) from counts);
end $$;
revoke all on function public.acsa_financial_admin_snapshot() from public,anon;
grant execute on function public.acsa_financial_admin_snapshot() to authenticated;
create or replace function public.acsa_grant_financial_extension(p_charge uuid,p_until date,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare today date:=(now() at time zone 'America/Argentina/Buenos_Aires')::date; cid uuid; prev date;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_admins where user_id=auth.uid()) then raise exception 'admin_required';end if;
 select contract_id into cid from public.acsa_tariff_charges where id=p_charge and concept='installment' and status<>'paid' for update;
 if not found then raise exception 'charge_unavailable';end if;
 select grace_until into prev from acsa_internal.acsa_monthly_schedule(cid,today) where charge_id=p_charge;
 if prev is null or p_until is null or p_until<=prev or p_until<today or p_until>today+30 or char_length(trim(coalesce(p_reason,''))) not between 10 and 500 then raise exception 'invalid_extension';end if;
 insert into acsa_internal.acsa_financial_extensions(charge_id,grace_until,reason,actor) values(p_charge,p_until,trim(p_reason),auth.uid());
 return jsonb_build_object('charge_id',p_charge,'grace_until',p_until);
end $$;
revoke all on function public.acsa_grant_financial_extension(uuid,date,text) from public,anon;
grant execute on function public.acsa_grant_financial_extension(uuid,date,text) to authenticated;
