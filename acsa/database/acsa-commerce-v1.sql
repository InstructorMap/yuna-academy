
create table public.acsa_course_prices(
 course_id text primary key references public.acsa_courses(id),
 amount_cents bigint not null check(amount_cents between 100 and 10000000000),
 discount_percent integer not null default 0 check(discount_percent between 0 and 95),
 discount_until timestamptz,
 max_installments integer not null default 1 check(max_installments between 1 and 12),
 enabled boolean not null default false,
 check(discount_percent=0 or discount_until is not null)
);
create table public.acsa_orders(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null, course_id text not null,
 amount_cents bigint not null check(amount_cents>0),
 currency text not null default 'ARS' check(currency='ARS'),
 max_installments integer not null check(max_installments between 1 and 12),
 status text not null default 'creating' check(status in ('creating','checkout','paid','review','expired')),
 collector_id text, preference_id text unique, checkout_url text,
 paid_payment_id text unique, created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '24 hours',
 paid_at timestamptz,
 foreign key(user_id,course_id) references public.acsa_enrollments(user_id,course_id)
);
create unique index acsa_one_open_order on public.acsa_orders(user_id,course_id) where status in ('creating','checkout','paid','review');
create table public.acsa_payment_events(
 payment_id text primary key check(payment_id ~ '^[0-9]+$'),
 order_id uuid not null references public.acsa_orders(id),
 status text not null, amount_cents bigint not null,
 updated_at timestamptz not null default now()
);
create table public.acsa_certificates(
 id uuid primary key default gen_random_uuid(), code uuid not null unique default gen_random_uuid(),
 user_id uuid not null, course_id text not null,
 holder_name text not null, course_title text not null, hours integer not null,
 issued_at timestamptz not null default now(),
 issued_by uuid not null references auth.users(id),
 review_note text not null check(char_length(trim(review_note)) between 10 and 2000),
 revoked_at timestamptz, unique(user_id,course_id),
 foreign key(user_id,course_id) references public.acsa_enrollments(user_id,course_id)
);
alter table public.acsa_course_prices enable row level security; revoke all on public.acsa_course_prices from public,anon,authenticated; grant all on public.acsa_course_prices to service_role;
alter table public.acsa_orders enable row level security; revoke all on public.acsa_orders from public,anon,authenticated; grant all on public.acsa_orders to service_role;
alter table public.acsa_payment_events enable row level security; revoke all on public.acsa_payment_events from public,anon,authenticated; grant all on public.acsa_payment_events to service_role;
alter table public.acsa_certificates enable row level security; revoke all on public.acsa_certificates from public,anon,authenticated; grant all on public.acsa_certificates to service_role;

grant select on public.acsa_course_prices,public.acsa_orders,public.acsa_certificates,public.acsa_payment_events to authenticated;
grant insert(course_id,amount_cents,discount_percent,discount_until,max_installments,enabled),update(amount_cents,discount_percent,discount_until,max_installments,enabled) on public.acsa_course_prices to authenticated;
create policy acsa_prices_read on public.acsa_course_prices for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and enabled));
create policy acsa_prices_add on public.acsa_course_prices for insert to authenticated with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_prices_edit on public.acsa_course_prices for update to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))) with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_orders_read on public.acsa_orders for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and user_id=(select auth.uid())));
create policy acsa_payment_events_read on public.acsa_payment_events for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_certificates_read on public.acsa_certificates for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and user_id=(select auth.uid())));
-- Server-only RPC. Row lock serializes checkout requests per enrollment.
create function public.acsa_begin_order(p_user uuid,p_course text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.acsa_enrollments%rowtype; pr public.acsa_course_prices%rowtype; o public.acsa_orders%rowtype; cents bigint;
begin
 select * into e from public.acsa_enrollments where user_id=p_user and course_id=p_course for update;
 if not found or e.status<>'pending' then raise exception 'enrollment_not_pending'; end if;
 select * into o from public.acsa_orders where user_id=p_user and course_id=p_course and status in ('creating','checkout','paid','review') for update;
 if found then
   if o.status='checkout' and o.expires_at>now() then return to_jsonb(o)||jsonb_build_object('reuse',true); end if;
   raise exception 'order_exists_review_required';
 end if;
 select * into pr from public.acsa_course_prices where course_id=p_course and enabled;
 if not found or not exists(select 1 from public.acsa_courses where id=p_course and published) then raise exception 'price_disabled'; end if;
 cents=pr.amount_cents;
 if pr.discount_percent>0 and pr.discount_until>now() then cents=round(cents::numeric*(100-pr.discount_percent)/100); end if;
 insert into public.acsa_orders(user_id,course_id,amount_cents,max_installments) values(p_user,p_course,cents,pr.max_installments) returning * into o;
 return to_jsonb(o)||jsonb_build_object('reuse',false);
end $$;
create function public.acsa_apply_mp_payment(p_order uuid,p_payment text,p_status text,p_amount bigint,p_currency text,p_collector text,p_live boolean) returns text language plpgsql security invoker set search_path='' as $$
declare o public.acsa_orders%rowtype; e public.acsa_enrollments%rowtype; prior uuid;
begin
 if p_payment !~ '^[0-9]+$' or p_live is distinct from true then raise exception 'invalid_payment'; end if;
 select * into o from public.acsa_orders where id=p_order for update;
 if not found then return 'unknown_order'; end if;
 if o.collector_id is null or o.collector_id<>p_collector or p_currency<>'ARS' or o.amount_cents<>p_amount then return 'mismatch'; end if;
 insert into public.acsa_payment_events(payment_id,order_id,status,amount_cents) values(p_payment,p_order,p_status,p_amount) on conflict(payment_id) do update set status=excluded.status,updated_at=now() where acsa_payment_events.order_id=excluded.order_id;
 select order_id into prior from public.acsa_payment_events where payment_id=p_payment;
 if prior is distinct from p_order then raise exception 'payment_already_bound'; end if;
 if p_status in ('refunded','charged_back','cancelled') and o.paid_payment_id=p_payment then
 update public.acsa_orders set status='review' where id=p_order; return 'review_refund';
 end if;
 if p_status<>'approved' then return 'not_approved'; end if;
 if o.paid_payment_id=p_payment then return 'already_applied'; end if;
 if o.paid_payment_id is not null or o.status in ('review','expired','creating') then
 update public.acsa_orders set status='review' where id=p_order;return 'review_payment'; end if;
 select * into e from public.acsa_enrollments where user_id=o.user_id and course_id=o.course_id for update;
 if not found or e.status<>'pending' then update public.acsa_orders set status='review' where id=p_order; return 'review_enrollment'; end if;
 update public.acsa_orders set status='paid',paid_payment_id=p_payment,paid_at=now() where id=p_order;
 update public.acsa_enrollments set status='active' where user_id=o.user_id and course_id=o.course_id and status='pending';
 return 'activated';
end $$;
create function public.acsa_issue_certificate(p_actor uuid,p_user uuid,p_course text,p_note text) returns uuid language plpgsql security invoker set search_path='' as $$
declare c uuid;
begin
 if not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'not_admin'; end if;
 if char_length(trim(p_note)) not between 10 and 2000 then raise exception 'review_required'; end if;
 insert into public.acsa_certificates(user_id,course_id,holder_name,course_title,hours,issued_by,review_note)
 select e.user_id,e.course_id,s.display_name,k.title,k.hours,p_actor,p_note from public.acsa_enrollments e
 join public.acsa_students s on s.user_id=e.user_id join public.acsa_courses k on k.id=e.course_id
 where e.user_id=p_user and e.course_id=p_course and e.status='completed'
 returning id into c;
 if c is null then raise exception 'completed_enrollment_required';end if;
 return c;
end $$;
revoke all on function public.acsa_begin_order(uuid,text),public.acsa_apply_mp_payment(uuid,text,text,bigint,text,text,boolean),public.acsa_issue_certificate(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.acsa_begin_order(uuid,text),public.acsa_apply_mp_payment(uuid,text,text,bigint,text,text,boolean),public.acsa_issue_certificate(uuid,uuid,text,text) to service_role;
