-- ACSA Paramédico · flexible: approved policy, no commercial activation.
-- Contract retains twelve nominal modules; 72 ordered subcharges, registration 0, GDA 73.
create table acsa_internal.acsa_flex_control(
 id smallint primary key check(id=1),enabled boolean not null default false,
 policy_version text not null check(policy_version='flex-paramedico-v1')
);
insert into acsa_internal.acsa_flex_control values(1,false,'flex-paramedico-v1');
create table acsa_internal.acsa_flex_modules(
 course_id text not null check(course_id='paramedico'),unit integer not null,
 position integer not null check(position between 1 and 12),
 title text not null,source_sha text not null,
 first_pdfs text[] not null check(cardinality(first_pdfs)>0),
 second_pdfs text[] not null check(cardinality(second_pdfs)>0),
 primary key(course_id,unit),unique(course_id,position)
);
alter table acsa_internal.acsa_flex_control enable row level security;
alter table acsa_internal.acsa_flex_modules enable row level security;
revoke all on acsa_internal.acsa_flex_control,acsa_internal.acsa_flex_modules from public,anon,authenticated;

-- Freeze the actual twelve published curriculum positions and the underlying private bundle SHA.
-- Each mapped PDF is physically present; not a public external resource URL.
with asset as (
 select convert_from(payload,'UTF8')::jsonb as doc,source_sha
 from public.acsa_private_assets where id='course-paramedico' and mime='application/json' and 'paramedico'=any(course_ids)
), ordered as (
 select unit,title,row_number() over(order by coalesce(display_order,unit),unit)::int as pos
 from public.acsa_course_units where course_id='paramedico' and not archived
), mapped as (
 select o.*,a.source_sha,u.v->'requiredDraft' as pdfs
 from ordered o cross join asset a
 cross join lateral jsonb_array_elements(a.doc->'program'->'units') u(v)
 where u.v->>'id'=o.unit::text
)
insert into acsa_internal.acsa_flex_modules(course_id,unit,position,title,source_sha,first_pdfs,second_pdfs)
select 'paramedico',m.unit,m.pos,m.title,m.source_sha,
 array(select v from jsonb_array_elements_text(m.pdfs) with ordinality p(v,n) where n<=ceil(jsonb_array_length(m.pdfs)/2.0) order by n),
 array(select v from jsonb_array_elements_text(m.pdfs) with ordinality p(v,n) where n>ceil(jsonb_array_length(m.pdfs)/2.0) order by n)
from mapped m
where jsonb_array_length(m.pdfs)>=2
 and not exists(select 1 from jsonb_array_elements_text(m.pdfs) p(v)
 where not exists(select 1 from public.acsa_private_assets a where a.id=p.v and a.mime='application/pdf' and 'paramedico'=any(a.course_ids)));

create or replace function acsa_internal.acsa_flex_amount(p_seq integer)
returns bigint language sql immutable set search_path='' as $$
 select case when p_seq in (0,73) then 7500000::bigint when p_seq between 1 and 72 then
 case when (p_seq-1)%6<3 then 1000000::bigint else 1500000::bigint end else null end
$$;
create or replace function acsa_internal.acsa_flex_content_ready()
returns boolean language sql stable security definer set search_path='' as $$
 select (select count(*)=12 from acsa_internal.acsa_flex_modules)
 and (select count(*)=12 from public.acsa_course_units where course_id='paramedico' and not archived)
 and not exists(
 select 1 from acsa_internal.acsa_flex_modules m
 where not exists(select 1 from public.acsa_course_units u where u.course_id=m.course_id and u.unit=m.unit and not u.archived)
 or not exists(select 1 from public.acsa_private_assets a where a.id='course-paramedico' and a.mime='application/json' and a.source_sha=m.source_sha and 'paramedico'=any(a.course_ids))
 or exists(select 1 from unnest(m.first_pdfs||m.second_pdfs) as p(id) where not exists(select 1 from public.acsa_private_assets a where a.id=p.id and a.mime='application/pdf' and 'paramedico'=any(a.course_ids)))
 )
$$;
create or replace function acsa_internal.acsa_flex_plan_ready()
returns boolean language sql stable security definer set search_path='' as $$
 select acsa_internal.acsa_flex_content_ready()
 and exists(select 1 from public.acsa_tariff_plans p join public.acsa_courses c on c.id=p.course_id
 where p.course_id='paramedico' and c.published and p.pricing_status='approved' and p.registration_cents=7500000 and p.installment_cents=7500000 and p.installment_count=12 and p.gda_cents=7500000)
$$;
create or replace function acsa_internal.acsa_flex_checkout_enabled()
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from acsa_internal.acsa_flex_control where id=1),false)
$$;

-- The authoritative proof is the verified PayHub settlement, amount and bound payment event.
-- Later negative provider verification blocks access even before a settlement status changes.
create or replace function acsa_internal.acsa_flex_charge_verified(p_charge uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.acsa_tariff_charges d
 join public.acsa_tariff_orders o on o.charge_id=d.id and o.paid_payment_id=d.payment_id
 join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=d.payment_id
 where d.id=p_charge and d.status='paid' and o.status='paid' and o.currency='ARS'
 and d.paid_at is not null and o.paid_at is not null and nullif(btrim(o.collector_id),'') is not null
 and o.amount_cents=d.amount_cents and e.amount_cents=d.amount_cents and e.status='approved'
 and not exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and
 (v.classification in ('refunded','charged_back','review') or v.refunded_cents>0)))
$$;
create or replace function acsa_internal.acsa_flex_paid_prefix(p_contract uuid)
returns integer language sql stable security definer set search_path='' as $$
 select case when not exists(select 1 from public.acsa_tariff_contracts where id=p_contract and mode='flexible') then -1
 else coalesce((select min(i) from generate_series(0,72) i
 left join public.acsa_tariff_charges d on d.contract_id=p_contract and d.sequence=i
 where d.id is null or d.amount_cents is distinct from acsa_internal.acsa_flex_amount(i)
 or d.concept is distinct from case when i=0 then 'registration' else 'installment' end
 or not acsa_internal.acsa_flex_charge_verified(d.id)),73)-1 end
$$;

-- Public quote contains only verified public titles and commercial terms, no asset IDs.
create or replace function public.acsa_flex_public_plan()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('course_id','paramedico','mode','flexible','policy_version','flex-paramedico-v1',
 'currency','ARS','registration_cents',7500000,'module_cents',7500000,'gda_cents',7500000,
 'total_cents',105000000,'discount_percent',0,'coins_allowed',false,'maturity_months',null::integer,
 'module_count',12,'block_count',72,'mapped',acsa_internal.acsa_flex_content_ready(),
 'checkout_enabled',acsa_internal.acsa_flex_checkout_enabled() and acsa_internal.acsa_flex_plan_ready(),
 'modules',coalesce((select jsonb_agg(jsonb_build_object('unit',unit,'position',position,'title',title,
 'blocks',(select jsonb_agg(jsonb_build_object('sequence',i,'cents',acsa_internal.acsa_flex_amount(i),'label',case i
 when 1 then 'Introducción y escenario' when 2 then 'Guía de estudio y preguntas' when 3 then 'Bibliografía privada I'
 when 4 then 'Bibliografía privada II' when 5 then 'Lección guiada' when 6 then 'Módulo completo y evaluación' end) order by i) from generate_series(1,6) i)) order by position) from acsa_internal.acsa_flex_modules),'[]'::jsonb))
$$;
create or replace function public.acsa_rewards_flex_preview(p_course text)
returns jsonb language sql stable security definer set search_path='' as $$
 select case when p_course='paramedico' then public.acsa_flex_public_plan()||jsonb_build_object('min_block_cents',1000000,'reason',case when acsa_internal.acsa_flex_checkout_enabled() and acsa_internal.acsa_flex_plan_ready() then 'available' else 'pilot_closed' end) else null end
$$;

-- Preserve existing tariff values, and explicitly describe flexible contracts.
alter table public.acsa_tariff_contracts drop constraint acsa_tariff_contracts_mode_check;
alter table public.acsa_tariff_contracts add constraint acsa_tariff_contracts_mode_check check(mode in ('monthly','full','flexible'));
alter table public.acsa_tariff_contracts add constraint acsa_tariff_contracts_flex_terms check(mode<>'flexible' or
 (course_id='paramedico' and registration_cents=7500000 and installment_cents=7500000 and installment_count=12 and gda_cents=7500000 and discount_percent=0));
alter table public.acsa_tariff_charges drop constraint acsa_tariff_charges_sequence_check;
alter table public.acsa_tariff_charges add constraint acsa_tariff_charges_sequence_check check(sequence between 0 and 73);

create or replace function acsa_internal.acsa_flex_create_contract(p_user uuid,p_course text)
returns uuid language plpgsql security definer set search_path='' as $$
declare e public.acsa_enrollments%rowtype;c public.acsa_tariff_contracts%rowtype;
begin
 if p_course is distinct from 'paramedico' or p_user is null then raise exception 'invalid_flex_course';end if;
 if not acsa_internal.acsa_flex_checkout_enabled() or not acsa_internal.acsa_flex_plan_ready() then raise exception 'flex_pilot_closed';end if;
 if not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then raise exception 'verified_account_required';end if;
 select * into e from public.acsa_enrollments where user_id=p_user and course_id=p_course for update;
 if not found then raise exception 'pending_enrollment_required';end if;
 select * into c from public.acsa_tariff_contracts where user_id=p_user and course_id=p_course;
 if found then if c.mode<>'flexible' then raise exception 'contract_exists';end if;return c.id;end if;
 if e.status<>'pending' then raise exception 'pending_enrollment_required';end if;
 if exists(select 1 from public.acsa_orders where user_id=p_user and course_id=p_course and status in ('creating','checkout','paid','review')) then raise exception 'legacy_order_exists';end if;
 insert into public.acsa_tariff_contracts(user_id,course_id,mode,registration_cents,installment_cents,installment_count,gda_cents,discount_percent)
 values(p_user,p_course,'flexible',7500000,7500000,12,7500000,0) returning * into c;
 insert into public.acsa_tariff_charges(contract_id,concept,sequence,amount_cents)
 select c.id,case when i=0 then 'registration' when i=73 then 'gda' else 'installment' end,i,acsa_internal.acsa_flex_amount(i) from generate_series(0,73) i;
 return c.id;
end $$;

create or replace function acsa_internal.acsa_flex_actor()
returns uuid language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null and not is_anonymous) then raise exception 'verified_account_required';end if;
 return uid;
end $$;
create or replace function public.acsa_flex_my_progress()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=acsa_internal.acsa_flex_actor(); c public.acsa_tariff_contracts%rowtype;
 e public.acsa_enrollments%rowtype; d public.acsa_tariff_charges%rowtype; prefix integer; next_allowed boolean;
begin
 select * into e from public.acsa_enrollments where user_id=uid and course_id='paramedico';
 select * into c from public.acsa_tariff_contracts where user_id=uid and course_id='paramedico';
 if c.id is null or c.mode<>'flexible' then return jsonb_build_object('enrollment_status',e.status,'contract_mode',c.mode,'prefix',-1,'checkout_enabled',acsa_internal.acsa_flex_checkout_enabled() and acsa_internal.acsa_flex_plan_ready());end if;
 prefix:=acsa_internal.acsa_flex_paid_prefix(c.id);
 select * into d from public.acsa_tariff_charges where contract_id=c.id and sequence=prefix+1;
 next_allowed:=coalesce(d.status='pending' and (d.concept<>'gda' or e.status='completed') and
 (d.concept<>'installment' or e.status in ('active','completed')) and not exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and status='review'),false);
 return jsonb_build_object('enrollment_status',e.status,'contract_mode',c.mode,'prefix',prefix,'mapped',acsa_internal.acsa_flex_content_ready(),
 'checkout_enabled',acsa_internal.acsa_flex_checkout_enabled(),'gda_paid',exists(select 1 from public.acsa_tariff_charges g where g.contract_id=c.id and g.sequence=73 and acsa_internal.acsa_flex_charge_verified(g.id)),
 'review',exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and x.status='review'),
 'next',case when next_allowed then jsonb_build_object('charge_id',d.id,'concept',d.concept,'sequence',d.sequence,'amount_cents',d.amount_cents) else null end);
end $$;

create or replace function acsa_internal.acsa_flex_allowed(p_actor uuid,p_unit integer,p_block integer)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(p_block between 1 and 6 and acsa_internal.acsa_flex_content_ready() and exists(
 select 1 from public.acsa_tariff_contracts c
 join public.acsa_enrollments e on e.user_id=c.user_id and e.course_id=c.course_id and e.status in ('active','completed')
 join acsa_internal.acsa_flex_modules m on m.course_id=c.course_id and m.unit=p_unit
 where c.user_id=p_actor and c.course_id='paramedico' and c.mode='flexible'
 and acsa_internal.acsa_flex_paid_prefix(c.id)>=(m.position-1)*6+p_block),false)
$$;
create or replace function public.acsa_flex_block(p_unit integer,p_block integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=acsa_internal.acsa_flex_actor(); m acsa_internal.acsa_flex_modules%rowtype;
 doc jsonb;s jsonb;l jsonb; ids text[]; files jsonb;
begin
 if not acsa_internal.acsa_flex_allowed(uid,p_unit,p_block) then raise exception 'block_locked';end if;
 select * into m from acsa_internal.acsa_flex_modules where course_id='paramedico' and unit=p_unit;
 select convert_from(payload,'UTF8')::jsonb into doc from public.acsa_private_assets where id='course-paramedico' and source_sha=m.source_sha;
 select v into s from jsonb_array_elements(doc->'study') a(v) where v->>'id'=p_unit::text;
 select v into l from jsonb_array_elements(doc->'lessons') a(v) where v->>'module'=p_unit::text;
 if p_block in (3,4) then
 ids:=case when p_block=3 then m.first_pdfs else m.second_pdfs end;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'title',a.title) order by x.n),'[]'::jsonb) into files from unnest(ids) with ordinality x(id,n) join public.acsa_private_assets a on a.id=x.id and a.mime='application/pdf';
 end if;
 return jsonb_build_object('unit',p_unit,'block',p_block,'title',m.title,'content',case p_block
 when 1 then jsonb_build_object('scenario',s->'scenario')
 when 2 then jsonb_build_object('mentor',s->'mentor','questions',s->'questions')
 when 3 then jsonb_build_object('pdfs',files)
 when 4 then jsonb_build_object('pdfs',files)
 when 5 then jsonb_build_object('lesson_title',l->'title','steps',l->'steps')
 when 6 then jsonb_build_object('complete',true,'campus_unit',p_unit)
 end);
end $$;
create or replace function public.acsa_flex_pdf(p_unit integer,p_block integer,p_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=acsa_internal.acsa_flex_actor(); m acsa_internal.acsa_flex_modules%rowtype; v jsonb;
begin
 if p_block not in (3,4) or not acsa_internal.acsa_flex_allowed(uid,p_unit,p_block) then raise exception 'block_locked';end if;
 select * into m from acsa_internal.acsa_flex_modules where course_id='paramedico' and unit=p_unit;
 if p_id is null or not (p_id=any(case when p_block=3 then m.first_pdfs else m.second_pdfs end)) then raise exception 'pdf_not_mapped';end if;
 select jsonb_build_object('title',title,'mime',mime,'base64',encode(payload,'base64')) into v from public.acsa_private_assets where id=p_id and mime='application/pdf' and 'paramedico'=any(course_ids);
 if v is null then raise exception 'pdf_unavailable';end if;
 return v;
end $$;
-- Internal functions explicitly restricted. Public plan is anonymous-safe; private RPCs use verified auth.uid().
revoke all on function acsa_internal.acsa_flex_amount(integer),acsa_internal.acsa_flex_content_ready(),acsa_internal.acsa_flex_plan_ready(),acsa_internal.acsa_flex_checkout_enabled(),acsa_internal.acsa_flex_charge_verified(uuid),acsa_internal.acsa_flex_paid_prefix(uuid),acsa_internal.acsa_flex_create_contract(uuid,text),acsa_internal.acsa_flex_actor(),acsa_internal.acsa_flex_allowed(uuid,integer,integer) from public,anon,authenticated;
grant execute on function acsa_internal.acsa_flex_create_contract(uuid,text),acsa_internal.acsa_flex_checkout_enabled(),acsa_internal.acsa_flex_paid_prefix(uuid),acsa_internal.acsa_flex_charge_verified(uuid),acsa_internal.acsa_flex_amount(integer) to service_role;
revoke all on function public.acsa_flex_public_plan(),public.acsa_flex_my_progress(),public.acsa_flex_block(integer,integer),public.acsa_flex_pdf(integer,integer,text) from public,anon,authenticated;
grant execute on function public.acsa_flex_public_plan() to anon,authenticated,service_role;
grant execute on function public.acsa_flex_my_progress(),public.acsa_flex_block(integer,integer),public.acsa_flex_pdf(integer,integer,text) to authenticated;


-- Existing checkout, academic and financial controls: only flexible branch changes.
CREATE OR REPLACE FUNCTION public.acsa_tariff_create_contract(p_user uuid, p_course text, p_mode text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare p public.acsa_tariff_plans%rowtype;e public.acsa_enrollments%rowtype;c public.acsa_tariff_contracts%rowtype;f int;i int;
begin
 if p_mode='flexible' then return acsa_internal.acsa_flex_create_contract(p_user,p_course);end if;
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
end $function$;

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
 if c.mode='flexible' and (not acsa_internal.acsa_flex_checkout_enabled() or d.sequence<>acsa_internal.acsa_flex_paid_prefix(c.id)+1 or d.amount_cents is distinct from acsa_internal.acsa_flex_amount(d.sequence)) then raise exception 'flex_charge_not_payable';end if;
 if exists(select 1 from public.acsa_tariff_orders z join public.acsa_tariff_payment_events v on v.order_id=z.id where z.charge_id=d.id and v.status in ('pending','in_process','authorized','in_mediation')) then raise exception 'payment_pending_verification';end if;
 -- Same contract/charge locks as the reservation. Until a net-settlement route
 -- is approved, an active reservation must not coexist with a gross checkout.
 if exists(select 1 from public.acsa_partner_coin_reservations where charge_id=d.id and state='reserved' and expires_at>clock_timestamp()) then raise exception 'coin_reservation_requires_review';end if;
 if d.status<>'pending' or exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) then raise exception 'charge_not_payable';end if;
 if (d.concept in ('registration','full') and e.status<>'pending') or (d.concept='installment' and e.status not in ('active','completed')) or (d.concept='gda' and e.status<>'completed') then raise exception 'academic_status';end if;
 select * into o from public.acsa_tariff_orders where charge_id=d.id and status in ('creating','checkout','paid','review') for update;
 if found then if o.amount_cents<>d.amount_cents then raise exception 'mixed_order_requires_dedicated_checkout';end if; if o.status='checkout' and o.expires_at>now() then return to_jsonb(o)||jsonb_build_object('reuse',true,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);end if;raise exception 'order_review_required';end if;
 insert into public.acsa_tariff_orders(charge_id,amount_cents) values(d.id,d.amount_cents) returning * into o;
 return to_jsonb(o)||jsonb_build_object('reuse',false,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);
end $function$;

CREATE OR REPLACE FUNCTION public.acsa_tariff_apply_payment(p_order uuid, p_payment text, p_status text, p_amount bigint, p_currency text, p_collector text, p_live boolean)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
 if (p_status in ('refunded','charged_back','cancelled') or (c.mode='flexible' and p_status='partial_refund')) and o.paid_payment_id=p_payment then
 update public.acsa_tariff_orders set status='review' where id=o.id;update public.acsa_tariff_charges set status='review' where id=d.id;return 'review_refund';end if;
 if p_status is distinct from 'approved' then return 'not_approved';end if;
 if o.paid_payment_id=p_payment then return 'already_applied';end if;
 if o.paid_payment_id is not null or o.status<>'checkout' or d.status<>'pending' or (d.concept in ('registration','full') and e.status<>'pending') or (d.concept='gda' and e.status<>'completed') then
 update public.acsa_tariff_orders set status='review' where id=o.id;update public.acsa_tariff_charges set status='review' where id=d.id;return 'review_payment';end if;
 update public.acsa_tariff_orders set status='paid',paid_payment_id=p_payment,paid_at=now() where id=o.id;
 update public.acsa_tariff_charges set status='paid',payment_id=p_payment,paid_at=now() where id=d.id;
 if d.concept in ('registration','full') then update public.acsa_enrollments set status='active' where user_id=c.user_id and course_id=c.course_id and status='pending';end if;
 return 'applied';
end $function$;

CREATE OR REPLACE FUNCTION public.acsa_tariff_dispatch_settlement(p_order uuid, p_payment text, p_status text, p_amount bigint, p_refund bigint, p_currency text, p_collector text, p_live boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result text;
begin
 if exists(select 1 from acsa_internal.acsa_rewards_orders where order_id=p_order) then
  return acsa_internal.acsa_rewards_settle(p_order,p_payment,p_status,p_amount,p_refund,p_currency,p_collector,p_live);
 end if;
 if exists(select 1 from acsa_internal.acsa_mixed_orders where order_id=p_order) then
  result:=acsa_internal.acsa_settle_mixed_order(p_order,p_payment,p_status,p_amount,p_refund,p_currency,p_collector,p_live);
  return case when result='already_refunded' then 'review_refund' else result end;
 end if;
 if coalesce(p_refund,0)>0 and p_status='approved' and exists(select 1 from public.acsa_tariff_orders o join public.acsa_tariff_charges d on d.id=o.charge_id join public.acsa_tariff_contracts c on c.id=d.contract_id where o.id=p_order and c.mode='flexible') then
  return public.acsa_tariff_apply_payment(p_order,p_payment,'partial_refund',p_amount,p_currency,p_collector,p_live);
 end if;
 return public.acsa_tariff_apply_payment(p_order,p_payment,p_status,p_amount,p_currency,p_collector,p_live);
end $function$;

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
 if c.mode='flexible' then
  if p_unit is null then return acsa_internal.acsa_flex_content_ready() and acsa_internal.acsa_flex_paid_prefix(c.id)=72;end if;
  return acsa_internal.acsa_flex_allowed(uid,p_unit,6);
 end if;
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
end $function$;

CREATE OR REPLACE FUNCTION acsa_internal.acsa_partial_course_bundle(p_course text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); doc jsonb; units jsonb; allowed integer[]; refs text[]; program jsonb; result jsonb; k text;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_enrollments where user_id=uid and course_id=p_course and status='active') then return null;end if;
 if not exists(select 1 from public.acsa_tariff_contracts where user_id=uid and course_id=p_course and mode in ('monthly','flexible')) then return null;end if;
 select convert_from(payload,'UTF8')::jsonb into doc from public.acsa_private_assets where id='course-'||p_course and p_course=any(course_ids) and mime='application/json';
 if doc is null then return null;end if;
 select coalesce(array_agg(unit),array[]::integer[]) into allowed from public.acsa_course_units where course_id=p_course and not archived and acsa_internal.acsa_financial_unit_allowed(p_course,unit);
 select coalesce(jsonb_agg(u order by ord),'[]'::jsonb) into units from jsonb_array_elements(coalesce(doc->'program'->'units','[]'::jsonb)) with ordinality a(u,ord) where u->>'id'~'^[0-9]{1,6}$' and (u->>'id')::integer=any(allowed);
 select coalesce(array_agg(distinct r),array[]::text[]) into refs from jsonb_array_elements(units) u cross join lateral jsonb_array_elements_text(coalesce(u->'requiredDraft','[]'::jsonb)||coalesce(u->'supplemental','[]'::jsonb)||coalesce(u->'audiovisual','[]'::jsonb)) r;
 program:=jsonb_build_object('id',p_course,'title',doc->'program'->'title','units',units);
 result:=jsonb_build_object('program',program,'tutor','{}'::jsonb,'rhythms','[]'::jsonb);
 foreach k in array array['bank','cases','lessons','simulation','study','resources','video'] loop
  result:=result||jsonb_build_object(k,(select coalesce(jsonb_agg(v order by ord),'[]'::jsonb) from jsonb_array_elements(coalesce(doc->k,'[]'::jsonb)) with ordinality a(v,ord)
   where case when k in ('resources','video') then v->>'id'=any(refs)
   when k='study' then case when v->>'id'~'^[0-9]{1,6}$' then (v->>'id')::integer=any(allowed) else false end
   else case when v->>'module'~'^[0-9]{1,6}$' then (v->>'module')::integer=any(allowed) else false end end));
 end loop;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION acsa_internal.acsa_course_not_overdue(p_course text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and (
 exists(select 1 from public.acsa_admins where user_id=auth.uid()) or exists(select 1 from public.acsa_staff_roles where user_id=auth.uid() and role='director' and active) or exists(select 1 from public.acsa_instructor_assignments where user_id=auth.uid() and course_id=p_course and active) or not exists(select 1 from public.acsa_tariff_contracts c where c.user_id=auth.uid() and c.course_id=p_course and (acsa_internal.acsa_contract_overdue(c.id) or (c.mode='flexible' and acsa_internal.acsa_flex_paid_prefix(c.id)<72))))
$function$;

CREATE OR REPLACE FUNCTION acsa_internal.acsa_require_academic_payments()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c public.acsa_tariff_contracts%rowtype; paid integer;
begin
 if TG_TABLE_NAME='acsa_enrollments' then
  if new.status<>'completed' then return new; end if;
  if TG_OP='UPDATE' then if old.status='completed' then return new;end if;end if;
 end if;
 select * into c from public.acsa_tariff_contracts where user_id=new.user_id and course_id=new.course_id;
 if not found then return new; end if;
 if c.mode='flexible' then
  if acsa_internal.acsa_flex_paid_prefix(c.id)<>72 then raise exception 'academic_payments_pending';end if;
  return new;
 end if;
 if c.mode='full' then
  if not exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and concept='full' and status='paid') then raise exception 'academic_payments_pending'; end if;
 else
  select count(*) into paid from public.acsa_tariff_charges where contract_id=c.id and concept='installment' and sequence between 1 and c.installment_count and status='paid';
  if paid<>c.installment_count or not exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and concept='registration' and status='paid') then raise exception 'academic_payments_pending'; end if;
 end if;
 return new;
end $function$;

CREATE OR REPLACE FUNCTION public.acsa_gda_finance_confirmed(p_contract uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select case when exists(select 1 from public.acsa_tariff_contracts where id=p_contract and mode='flexible') then
 acsa_internal.acsa_flex_paid_prefix(p_contract)=72 and exists(
  select 1 from public.acsa_tariff_charges d where d.contract_id=p_contract and d.sequence=73 and d.concept='gda' and d.amount_cents=acsa_internal.acsa_flex_amount(73) and acsa_internal.acsa_flex_charge_verified(d.id))
 and (select count(*)=74 and sum(amount_cents)=105000000 from public.acsa_tariff_charges where contract_id=p_contract)
 else coalesce((select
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
 where c.id=p_contract group by c.id),false) end
$function$;

create or replace function public.acsa_flex_finance_read(p_contract uuid)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=acsa_internal.acsa_flex_actor();
begin
 if not exists(select 1 from public.acsa_tariff_contracts c where c.id=p_contract and c.mode='flexible' and (c.user_id=uid or exists(select 1 from public.acsa_admins where user_id=uid))) then raise exception 'forbidden';end if;
 return public.acsa_gda_finance_confirmed(p_contract);
end $$;
revoke all on function public.acsa_flex_finance_read(uuid) from public,anon,authenticated;
grant execute on function public.acsa_flex_finance_read(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.acsa_gda_readiness(p_user uuid, p_course text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare e public.acsa_enrollments%rowtype;c public.acsa_tariff_contracts%rowtype;
academic_ok boolean;finance_ok boolean:=false;photo_ok boolean;signatures_ok boolean:=false;is_admin boolean;
n bigint; paid_n bigint; total numeric; gda_n bigint; full_n bigint; reg_n bigint; installment_n bigint;
begin
 if (select auth.uid()) is null or coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) then raise exception 'auth_required';end if;
 is_admin:=exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()));
 if p_user is distinct from (select auth.uid()) and not is_admin then raise exception 'forbidden';end if;
 select * into e from public.acsa_enrollments where user_id=p_user and course_id=p_course;
 if not found then return jsonb_build_object('state','no_enrollment','issuance_enabled',false);end if;
 academic_ok:=e.status='completed' and exists(select 1 from public.acsa_certificates x where x.user_id=p_user and x.course_id=p_course and x.revoked_at is null);
 select * into c from public.acsa_tariff_contracts where user_id=p_user and course_id=p_course;
 if found then
 select count(*),count(*) filter(where d.status='paid' and d.paid_at is not null and d.payment_id is not null),coalesce(sum(d.amount_cents),0),count(*) filter(where d.concept='gda' and d.amount_cents=c.gda_cents),count(*) filter(where d.concept='full' and d.amount_cents=c.total_cents),count(*) filter(where d.concept='registration' and d.amount_cents=c.registration_cents),count(*) filter(where d.concept='installment' and d.amount_cents=c.installment_cents)
 into n,paid_n,total,gda_n,full_n,reg_n,installment_n from public.acsa_tariff_charges d where d.contract_id=c.id;
 finance_ok:=case when c.mode='flexible' then public.acsa_flex_finance_read(c.id) else n=paid_n and total=c.total_cents and ((c.mode='full' and n=1 and full_n=1) or (c.mode='monthly' and n=c.installment_count+2 and gda_n=1 and reg_n=1 and installment_n=c.installment_count)) end;
 end if;
 photo_ok:=exists(select 1 from storage.objects s where s.bucket_id='acsa-gda-photos' and s.name=p_user::text||'/photo.jpg');
 if is_admin then signatures_ok:=(select count(*)=2 from storage.objects s where s.bucket_id='acsa-gda-signatures' and s.name in ('academic.png','general.png'));end if;
 return jsonb_build_object('state','review','academic_ok',academic_ok,'finance_record_ok',finance_ok,'photo_available',photo_ok,'signatures_available',case when is_admin then signatures_ok else null end,'issuance_enabled',false);
end $function$;

CREATE OR REPLACE FUNCTION acsa_internal.acsa_reserve_mixed_credit(p_actor uuid, p_charge uuid, p_amount bigint, p_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare cfg public.acsa_partner_program%rowtype; c public.acsa_tariff_contracts%rowtype; d public.acsa_tariff_charges%rowtype; a public.acsa_partners%rowtype; old public.acsa_partner_coin_reservations%rowtype; r uuid; l record; remaining bigint; take bigint; until_at timestamptz; cap bigint;
begin
 select * into cfg from public.acsa_partner_program where id=1 for share;
 if not found or not exists(select 1 from acsa_internal.acsa_mixed_checkout_control where id=1 and enabled for share) then raise exception 'mixed_disabled';end if;
 if p_actor is null or p_charge is null or p_key is null or p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_request';end if;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=p_charge for update of t;
 if not found or c.user_id<>p_actor then raise exception 'forbidden';end if;
 if c.mode='flexible' then raise exception 'flex_no_coins';end if;
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 select * into a from public.acsa_partners where user_id=p_actor for update;
 if not found or a.status<>'approved' then raise exception 'forbidden';end if;
 select * into old from public.acsa_partner_coin_reservations where partner_id=a.id and request_key=p_key;
 if found then
  if old.charge_id<>p_charge or old.amount_ac_cents<>p_amount then raise exception 'idempotency_conflict';end if;
  return jsonb_build_object('reservation_id',old.id,'state',case when old.state='reserved' and old.expires_at<=clock_timestamp() then 'expired' else old.state end,'credit_ac_cents',old.amount_ac_cents,'cash_due_preview_cents',old.gross_cents-old.amount_ac_cents,'executable',false);
 end if;
 if exists(select 1 from public.acsa_partner_recovery_cases where partner_id=a.id and resolved_at is null) then raise exception 'financial_review_required';end if;
 if d.concept<>'installment' or d.status<>'pending' or d.amount_cents<=p_amount or exists(select 1 from public.acsa_tariff_orders where charge_id=d.id) then raise exception 'charge_ineligible';end if;
 if not exists(select 1 from public.acsa_tariff_plans where course_id=c.course_id and pricing_status='approved') then raise exception 'price_unavailable';end if;
 -- Conservative cap on the lower of current approved list and contracted net installment.
 select floor(least(installment_cents,d.amount_cents)::numeric*cfg.max_redemption_bps/10000)::bigint into cap from public.acsa_tariff_plans where course_id=c.course_id and pricing_status='approved';
 if cap is null or p_amount>cap then raise exception 'redemption_limit';end if;
 update public.acsa_partner_coin_reservations set state='expired' where partner_id=a.id and state='reserved' and expires_at<=clock_timestamp();
 if exists(select 1 from public.acsa_partner_coin_reservations where charge_id=d.id and state='reserved') then raise exception 'reservation_exists';end if;
 until_at:=clock_timestamp()+interval '15 minutes';
 insert into public.acsa_partner_coin_reservations(partner_id,charge_id,request_key,amount_ac_cents,gross_cents,expires_at) values(a.id,d.id,p_key,p_amount,d.amount_cents,until_at) returning id into r;
 remaining:=p_amount;
 for l in
  select cl.id,cl.remaining_ac_cents,coalesce((select sum(al.amount_ac_cents) from public.acsa_partner_coin_allocations al join public.acsa_partner_coin_reservations re on re.id=al.reservation_id where al.lot_id=cl.id and re.state='reserved' and re.expires_at>clock_timestamp()),0)::bigint as reserved
  from public.acsa_partner_coin_lots cl where cl.partner_id=a.id and cl.expires_at>until_at and cl.remaining_ac_cents>0 order by cl.expires_at,cl.id for update of cl
 loop
  take:=least(remaining,greatest(l.remaining_ac_cents-l.reserved,0));
  if take>0 then insert into public.acsa_partner_coin_allocations values(r,l.id,take);remaining:=remaining-take;end if;
  exit when remaining=0;
 end loop;
 if remaining<>0 then raise exception 'insufficient_coins';end if;
 return jsonb_build_object('reservation_id',r,'state','reserved','credit_ac_cents',p_amount,'cash_due_preview_cents',d.amount_cents-p_amount,'executable',false);
end $function$;

CREATE OR REPLACE FUNCTION acsa_internal.acsa_begin_mixed_order(p_actor uuid, p_reservation uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.acsa_partner_coin_reservations%rowtype; d public.acsa_tariff_charges%rowtype;c public.acsa_tariff_contracts%rowtype;a public.acsa_partners%rowtype;o public.acsa_tariff_orders%rowtype;m acsa_internal.acsa_mixed_orders%rowtype;q jsonb;
begin
 if not exists(select 1 from acsa_internal.acsa_mixed_checkout_control where id=1 and enabled for share) then raise exception 'mixed_disabled';end if;
 select * into r from public.acsa_partner_coin_reservations where id=p_reservation;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=r.charge_id;
 if c.id is null or c.user_id is distinct from p_actor then raise exception 'forbidden';end if;
 if c.mode='flexible' then raise exception 'flex_no_coins';end if;
 perform 1 from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=r.charge_id for update;
 select * into a from public.acsa_partners where id=r.partner_id for update;
 select * into r from public.acsa_partner_coin_reservations where id=p_reservation for update;
 select * into m from acsa_internal.acsa_mixed_orders where reservation_id=r.id;
 if found then
  select * into o from public.acsa_tariff_orders where id=m.order_id;
  if m.state='reserved' and r.state='reserved' and r.expires_at>clock_timestamp() and o.status='checkout' and not exists(select 1 from public.acsa_tariff_payment_events v where v.order_id=o.id and v.status in ('pending','in_process','authorized','in_mediation')) then return to_jsonb(o)||jsonb_build_object('reuse',true,'coin_cents',m.coin_cents);end if;
  raise exception 'mixed_order_review';
 end if;
 q:=acsa_internal.acsa_mixed_payment_preflight(r.id);
 insert into public.acsa_tariff_orders(charge_id,amount_cents,expires_at) values(d.id,(q->>'cash_cents')::bigint,r.expires_at) returning * into o;
 insert into acsa_internal.acsa_mixed_orders(order_id,reservation_id,gross_cents,coin_cents,cash_cents) values(o.id,r.id,d.amount_cents,r.amount_ac_cents,o.amount_cents);
 return to_jsonb(o)||jsonb_build_object('reuse',false,'coin_cents',r.amount_ac_cents);
end $function$;

CREATE OR REPLACE FUNCTION public.acsa_my_coin_preview()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
with partner as (select id from public.acsa_partners where user_id=auth.uid() and status='approved' and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)),
cfg as (select p.max_redemption_bps,x.enabled as operations_enabled from public.acsa_partner_program p cross join acsa_internal.acsa_mixed_checkout_control x where p.id=1 and x.id=1),
balance as (select coalesce(sum(greatest(l.remaining_ac_cents-coalesce((select sum(a.amount_ac_cents) from public.acsa_partner_coin_allocations a join public.acsa_partner_coin_reservations r on r.id=a.reservation_id where a.lot_id=l.id and r.state='reserved' and r.expires_at>now()),0),0)),0) as available from public.acsa_partner_coin_lots l join partner p on p.id=l.partner_id where l.expires_at>now()+interval '15 minutes'),
eligible as (select d.id,least(b.available,floor(least(t.installment_cents,d.amount_cents)::numeric*cfg.max_redemption_bps/10000),d.amount_cents-1)::bigint as max_credit_cents,d.amount_cents from public.acsa_tariff_contracts c join public.acsa_tariff_charges d on d.contract_id=c.id join public.acsa_tariff_plans t on t.course_id=c.course_id and t.pricing_status='approved' cross join cfg cross join balance b where c.user_id=auth.uid() and c.mode<>'flexible' and exists(select 1 from partner) and d.concept='installment' and d.status='pending' and not exists(select 1 from public.acsa_tariff_orders o where o.charge_id=d.id) and not exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) and not exists(select 1 from public.acsa_partner_recovery_cases r join partner p on p.id=r.partner_id where r.resolved_at is null))
select jsonb_build_object('eligible_partner',exists(select 1 from partner),'available_ac_cents',b.available,'max_redemption_bps',cfg.max_redemption_bps,'operations_enabled',cfg.operations_enabled,'executable',cfg.operations_enabled and exists(select 1 from partner),'resume',coalesce((select jsonb_agg(jsonb_build_object('id',o.charge_id,'coin_cents',m.coin_cents,'cash_cents',m.cash_cents,'can_resume',o.status='checkout' and r.state='reserved' and r.expires_at>now() and not exists(select 1 from public.acsa_tariff_payment_events v where v.order_id=o.id and v.status in ('pending','in_process','authorized','in_mediation')))) from acsa_internal.acsa_mixed_orders m join public.acsa_tariff_orders o on o.id=m.order_id join public.acsa_partner_coin_reservations r on r.id=m.reservation_id join partner p on p.id=r.partner_id where m.state in ('reserved','review')),'[]'::jsonb),'charges',coalesce((select jsonb_agg(to_jsonb(e)) from eligible e where max_credit_cents>0),'[]'::jsonb)) from balance b cross join cfg
$function$;

-- Verify all twelve modules and all six nonempty deliverables before committing.
do $$
declare m record; doc jsonb;s jsonb;l jsonb;
begin
 if not acsa_internal.acsa_flex_content_ready() or not acsa_internal.acsa_flex_plan_ready() then raise exception 'flex_map_incomplete';end if;
 if (select sum(acsa_internal.acsa_flex_amount(i)) from generate_series(0,73)i)<>105000000 then raise exception 'flex_total_invalid';end if;
 if exists(select 1 from generate_series(0,11) n where (select sum(acsa_internal.acsa_flex_amount(n*6+i)) from generate_series(1,6)i)<>7500000) then raise exception 'flex_module_invalid';end if;
 select convert_from(payload,'UTF8')::jsonb into doc from public.acsa_private_assets where id='course-paramedico';
 for m in select * from acsa_internal.acsa_flex_modules loop
  select v into s from jsonb_array_elements(doc->'study') a(v) where v->>'id'=m.unit::text;
  select v into l from jsonb_array_elements(doc->'lessons') a(v) where v->>'module'=m.unit::text;
  if s is null or l is null or nullif(s->>'scenario','') is null or coalesce(jsonb_array_length(s->'mentor'),0)=0 or coalesce(jsonb_array_length(s->'questions'),0)=0 or coalesce(jsonb_array_length(l->'steps'),0)=0
  or not exists(select 1 from jsonb_array_elements(doc->'bank') a(v) where v->>'module'=m.unit::text) then raise exception 'flex_content_incomplete_unit_%',m.unit;end if;
 end loop;
 if acsa_internal.acsa_flex_checkout_enabled() then raise exception 'flex_must_start_closed';end if;
end $$;