begin;
create table public.acsa_tariff_contracts (
 id uuid primary key default gen_random_uuid(),user_id uuid not null,course_id text not null,mode text not null check(mode in ('monthly','full')),
 registration_cents bigint not null check(registration_cents>0),installment_cents bigint not null check(installment_cents>0),
 installment_count int not null check(installment_count between 1 and 36),gda_cents bigint not null check(gda_cents>0),
 discount_percent int not null check(discount_percent in (0,20)),currency text not null default 'ARS' check(currency='ARS'),
 total_cents bigint generated always as (registration_cents+installment_cents*installment_count+gda_cents) stored,
 created_at timestamptz not null default now(),unique(user_id,course_id),foreign key(user_id,course_id) references public.acsa_enrollments(user_id,course_id),
 check(mode<>'full' or discount_percent=20),
 check(course_id<>'paramedico' or least(registration_cents,installment_cents,gda_cents)>=6000000)
);
create table public.acsa_tariff_charges (
 id uuid primary key default gen_random_uuid(),contract_id uuid not null references public.acsa_tariff_contracts(id),
 concept text not null check(concept in ('registration','installment','gda','full')),sequence int not null check(sequence between 0 and 37),
 amount_cents bigint not null check(amount_cents>0),status text not null default 'pending' check(status in ('pending','paid','review')),
 paid_at timestamptz,payment_id text unique,unique(contract_id,sequence),
 check((status<>'paid') or (payment_id is not null and paid_at is not null))
);
create table public.acsa_tariff_orders (
 id uuid primary key default gen_random_uuid(),charge_id uuid not null references public.acsa_tariff_charges(id),
 amount_cents bigint not null check(amount_cents>0),currency text not null default 'ARS' check(currency='ARS'),
 status text not null default 'creating' check(status in ('creating','checkout','paid','review','expired')),
 collector_id text,preference_id text unique,checkout_url text,paid_payment_id text unique,created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '24 hours',paid_at timestamptz
);
create unique index acsa_tariff_one_open on public.acsa_tariff_orders(charge_id) where status in ('creating','checkout','paid','review');
create table public.acsa_tariff_payment_events (
 payment_id text primary key check(payment_id ~ '^[0-9]+$'),order_id uuid not null references public.acsa_tariff_orders(id),
 status text not null,amount_cents bigint not null,updated_at timestamptz not null default now()
);
alter table public.acsa_tariff_contracts enable row level security;alter table public.acsa_tariff_charges enable row level security;
alter table public.acsa_tariff_orders enable row level security;alter table public.acsa_tariff_payment_events enable row level security;
revoke all on public.acsa_tariff_contracts,public.acsa_tariff_charges,public.acsa_tariff_orders,public.acsa_tariff_payment_events from public,anon,authenticated;
grant all on public.acsa_tariff_contracts,public.acsa_tariff_charges,public.acsa_tariff_orders,public.acsa_tariff_payment_events to service_role;
grant select on public.acsa_tariff_contracts,public.acsa_tariff_charges to authenticated;
create policy acsa_tariff_contracts_read on public.acsa_tariff_contracts for select to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and (user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_tariff_charges_read on public.acsa_tariff_charges for select to authenticated using (exists(select 1 from public.acsa_tariff_contracts c where c.id=contract_id));
-- Server-only contract snapshot, explicit selection. No payment is simulated or granted here.
create function public.acsa_tariff_create_contract(p_user uuid,p_course text,p_mode text) returns uuid language plpgsql security invoker set search_path='' as $$
declare p public.acsa_tariff_plans%rowtype;e public.acsa_enrollments%rowtype;c public.acsa_tariff_contracts%rowtype;f int;i int;
begin
 if p_mode is null or p_mode not in ('monthly','full') then raise exception 'invalid_mode';end if;
 select * into e from public.acsa_enrollments where user_id=p_user and course_id=p_course for update;
 if not found or e.status<>'pending' then raise exception 'pending_enrollment_required';end if;
 if exists(select 1 from public.acsa_orders where user_id=p_user and course_id=p_course and status in ('creating','checkout','paid','review')) then raise exception 'legacy_order_exists';end if;
 select * into c from public.acsa_tariff_contracts where user_id=p_user and course_id=p_course;
 if found then if c.mode<>p_mode then raise exception 'contract_exists';end if;return c.id;end if;
 select * into p from public.acsa_tariff_plans where course_id=p_course and pricing_status='approved';
 if not found or not exists(select 1 from public.acsa_courses where id=p_course and published) then raise exception 'price_unavailable';end if;
 f:=case when p_mode='full' or exists(select 1 from public.acsa_benefit_requests where user_id=p_user and course_id=p_course and status='approved') then 80 else 100 end;
 insert into public.acsa_tariff_contracts(user_id,course_id,mode,registration_cents,installment_cents,installment_count,gda_cents,discount_percent)
 values(p_user,p_course,p_mode,p.registration_cents*f/100,p.installment_cents*f/100,p.installment_count,p.gda_cents*f/100,100-f) returning * into c;
 if p_mode='full' then insert into public.acsa_tariff_charges(contract_id,concept,sequence,amount_cents) values(c.id,'full',0,c.total_cents);
 else
 insert into public.acsa_tariff_charges(contract_id,concept,sequence,amount_cents) values(c.id,'registration',0,c.registration_cents);
 for i in 1..c.installment_count loop insert into public.acsa_tariff_charges(contract_id,concept,sequence,amount_cents) values(c.id,'installment',i,c.installment_cents);end loop;
 insert into public.acsa_tariff_charges(contract_id,concept,sequence,amount_cents) values(c.id,'gda',c.installment_count+1,c.gda_cents);
 end if;
 return c.id;
end $$;
create function public.acsa_tariff_begin_order(p_user uuid,p_charge uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.acsa_tariff_contracts%rowtype;d public.acsa_tariff_charges%rowtype;o public.acsa_tariff_orders%rowtype;e public.acsa_enrollments%rowtype;
begin
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=p_charge and t.user_id=p_user;
 if not found then raise exception 'charge_unavailable';end if;
 select * into e from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 if d.status<>'pending' or exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) then raise exception 'charge_not_payable';end if;
 if (d.concept in ('registration','full') and e.status<>'pending') or (d.concept='installment' and e.status not in ('active','completed')) or (d.concept='gda' and e.status<>'completed') then raise exception 'academic_status';end if;
 select * into o from public.acsa_tariff_orders where charge_id=d.id and status in ('creating','checkout','paid','review') for update;
 if found then if o.status='checkout' and o.expires_at>now() then return to_jsonb(o)||jsonb_build_object('reuse',true,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);end if;raise exception 'order_review_required';end if;
 insert into public.acsa_tariff_orders(charge_id,amount_cents) values(d.id,d.amount_cents) returning * into o;
 return to_jsonb(o)||jsonb_build_object('reuse',false,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);
end $$;
create function public.acsa_tariff_apply_payment(p_order uuid,p_payment text,p_status text,p_amount bigint,p_currency text,p_collector text,p_live boolean) returns text language plpgsql security invoker set search_path='' as $$
declare o public.acsa_tariff_orders%rowtype;d public.acsa_tariff_charges%rowtype;c public.acsa_tariff_contracts%rowtype;e public.acsa_enrollments%rowtype;prior uuid;
begin
 if p_payment is null or p_payment !~ '^[0-9]+$' or p_live is distinct from true then raise exception 'invalid_payment';end if;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id join public.acsa_tariff_orders y on y.charge_id=x.id where y.id=p_order;
 if not found then return 'unknown_order';end if;
 select * into e from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=(select charge_id from public.acsa_tariff_orders where id=p_order) for update;
 select * into o from public.acsa_tariff_orders where id=p_order for update;
 if o.collector_id is null or p_collector is distinct from o.collector_id or p_currency is distinct from 'ARS' or p_amount is distinct from o.amount_cents or d.amount_cents<>o.amount_cents then return 'mismatch';end if;
 insert into public.acsa_tariff_payment_events(payment_id,order_id,status,amount_cents) values(p_payment,p_order,p_status,p_amount) on conflict(payment_id) do update set status=excluded.status,updated_at=now() where acsa_tariff_payment_events.order_id=excluded.order_id;
 select order_id into prior from public.acsa_tariff_payment_events where payment_id=p_payment;
 if prior is distinct from p_order or exists(select 1 from public.acsa_payment_events where payment_id=p_payment) then raise exception 'payment_already_bound';end if;
 if p_status in ('refunded','charged_back','cancelled') and o.paid_payment_id=p_payment then
 update public.acsa_tariff_orders set status='review' where id=o.id;update public.acsa_tariff_charges set status='review' where id=d.id;return 'review_refund';end if;
 if p_status is distinct from 'approved' then return 'not_approved';end if;
 if o.paid_payment_id=p_payment then return 'already_applied';end if;
 if o.paid_payment_id is not null or o.status<>'checkout' or d.status<>'pending' or (d.concept in ('registration','full') and e.status<>'pending') or (d.concept='gda' and e.status<>'completed') then
 update public.acsa_tariff_orders set status='review' where id=o.id;update public.acsa_tariff_charges set status='review' where id=d.id;return 'review_payment';end if;
 update public.acsa_tariff_orders set status='paid',paid_payment_id=p_payment,paid_at=now() where id=o.id;
 update public.acsa_tariff_charges set status='paid',payment_id=p_payment,paid_at=now() where id=d.id;
 if d.concept in ('registration','full') then update public.acsa_enrollments set status='active' where user_id=c.user_id and course_id=c.course_id and status='pending';end if;
 return 'applied';
end $$;
revoke all on function public.acsa_tariff_create_contract(uuid,text,text),public.acsa_tariff_begin_order(uuid,uuid),public.acsa_tariff_apply_payment(uuid,text,text,bigint,text,text,boolean) from public,anon,authenticated;
grant execute on function public.acsa_tariff_create_contract(uuid,text,text),public.acsa_tariff_begin_order(uuid,uuid),public.acsa_tariff_apply_payment(uuid,text,text,bigint,text,text,boolean) to service_role;
commit;