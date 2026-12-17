-- REGISA D2. Isolated rules, pricing and evaluation; no changes to other registries.
create table public.regisa_programs (
 target text primary key check(target in ('first_responder','prehospital_basic','paramedic','advanced','management')),
 title text not null, price_cents bigint not null check(price_cents between 10000 and 100000000),
 renewal_cents bigint not null check(renewal_cents between 10000 and 100000000),
 question_count int not null default 20 check(question_count between 10 and 60),
 passing_percent int not null default 80 check(passing_percent between 70 and 100),
 duration_minutes int not null default 45 check(duration_minutes between 10 and 120),
 validity_months int not null default 12 check(validity_months between 6 and 36),
 enabled boolean not null default false
);
insert into public.regisa_programs(target,title,price_cents,renewal_cents) values
('first_responder','Primer respondiente',4500000,2500000),
('prehospital_basic','Atención prehospitalaria básica',5500000,3000000),
('paramedic','Paramédico Profesional · certificación institucional',7500000,4000000),
('advanced','Atención prehospitalaria avanzada',9000000,4500000),
('management','Coordinación e instrucción',6500000,3500000);
create table regisa_private.questions(
 id uuid primary key default gen_random_uuid(), target text not null check(target='core' or target in ('first_responder','prehospital_basic','paramedic','advanced','management')),
 prompt text not null check(length(trim(prompt)) between 10 and 2000), options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options)=4),
 correct int not null check(correct between 0 and 3), reference text not null default '', approved boolean not null default false, created_at timestamptz not null default now()
);
create table public.regisa_orders(
 id uuid primary key default gen_random_uuid(), application_id uuid not null references public.regisa_applications(id), user_id uuid not null references auth.users(id),
 amount_cents bigint not null check(amount_cents>0), currency text not null default 'ARS' check(currency='ARS'),
 status text not null default 'creating' check(status in ('creating','checkout','paid','review','expired')),
 collector_id text, preference_id text, checkout_url text, payment_id text unique, paid_at timestamptz,
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '30 minutes'
);
create unique index regisa_order_active on public.regisa_orders(application_id) where status in ('creating','checkout','paid');
create table public.regisa_attempts(
 id uuid primary key default gen_random_uuid(), application_id uuid not null references public.regisa_applications(id), user_id uuid not null references auth.users(id),
 order_id uuid not null references public.regisa_orders(id), started_at timestamptz not null default now(), deadline timestamptz not null,
 passing_percent int not null, status text not null default 'in_progress' check(status in ('in_progress','passed','failed','expired')), score int check(score between 0 and 100), submitted_at timestamptz
);
create unique index regisa_attempt_once on public.regisa_attempts(order_id);
create table regisa_private.attempt_questions(
 attempt_id uuid not null references public.regisa_attempts(id), position int not null, prompt text not null, options jsonb not null, correct int not null,
 primary key(attempt_id,position)
);
create table public.regisa_practical(
 application_id uuid primary key references public.regisa_applications(id), evaluator_id uuid not null references auth.users(id),
 result text not null check(result in ('passed','failed')), evidence text not null check(length(trim(evidence)) between 10 and 3000), evaluated_at timestamptz not null default now()
);
alter table public.regisa_credentials add column if not exists holder_name text;
create unique index regisa_cert_once on public.regisa_credentials(application_id) where kind='competency';
create table public.regisa_institution_leads(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), institution text not null check(length(trim(institution)) between 3 and 160), contact_name text not null check(length(trim(contact_name)) between 3 and 160),
 email text not null check(length(email) between 5 and 254), message text not null check(length(message) between 10 and 2000),
 status text not null default 'new' check(status in ('new','contacted','meeting','closed')), created_at timestamptz not null default now()
);
alter table public.regisa_programs enable row level security;
alter table public.regisa_orders enable row level security;
alter table public.regisa_attempts enable row level security;
alter table public.regisa_practical enable row level security;
alter table public.regisa_institution_leads enable row level security;
alter table regisa_private.questions enable row level security;
alter table regisa_private.attempt_questions enable row level security;
revoke all on public.regisa_programs,public.regisa_orders,public.regisa_attempts,public.regisa_practical,public.regisa_institution_leads,regisa_private.questions,regisa_private.attempt_questions from public,anon,authenticated;
grant select on public.regisa_programs to anon,authenticated;
grant select on public.regisa_orders,public.regisa_attempts,public.regisa_practical,public.regisa_institution_leads to authenticated;
create policy regisa_program_public on public.regisa_programs for select to anon using(enabled);
create policy regisa_program_staff on public.regisa_programs for select to authenticated using(enabled or (select regisa_private.is_staff()));
-- Separate admin recognition; private helper definer functions explicitly enforce actor, owner and state.
create function regisa_private.admin() returns boolean language sql stable security invoker set search_path='' as $$ select exists(select 1 from public.regisa_staff where user_id=auth.uid() and active and role='admin') $$;
create policy regisa_orders_read on public.regisa_orders for select to authenticated using(user_id=auth.uid() or regisa_private.is_staff());
create policy regisa_attempt_read on public.regisa_attempts for select to authenticated using(user_id=auth.uid() or regisa_private.is_staff());
create policy regisa_practical_read on public.regisa_practical for select to authenticated using(regisa_private.is_staff() or exists(select 1 from public.regisa_applications a where a.id=application_id and a.user_id=auth.uid()));
create policy regisa_lead_read on public.regisa_institution_leads for select to authenticated using(regisa_private.is_staff());
-- Security-definer dispatcher in private schema; REST wrapper uses invoker. All state-changing operations fenced.
create function regisa_private.commercial(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); a public.regisa_applications; pr public.regisa_programs; o public.regisa_orders; t public.regisa_attempts; practical public.regisa_practical; c public.regisa_credentials; aid uuid; tid uuid; n int; score_n int; result jsonb; qid uuid; isadmin boolean; isstaff boolean; answer_array jsonb;
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'authentication_required'; end if;
 select exists(select 1 from public.regisa_staff where user_id=actor and active),exists(select 1 from public.regisa_staff where user_id=actor and active and role='admin') into isstaff,isadmin;
 if p_action='admin_catalog' then
  if not isadmin then raise exception 'forbidden'; end if;
  return jsonb_build_object('programs',(select jsonb_agg(to_jsonb(p) || jsonb_build_object('approved_questions',(select count(*) from regisa_private.questions q where q.approved and q.target in ('core',p.target)),'specialty_questions',(select count(*) from regisa_private.questions q where q.approved and q.target=p.target))) from public.regisa_programs p),'questions',(select coalesce(jsonb_agg(to_jsonb(q) order by created_at desc),'[]'::jsonb) from regisa_private.questions q));
 elsif p_action='save_question' then
  if not isadmin then raise exception 'forbidden'; end if;
  if jsonb_typeof(p_data->'options')<>'array' or jsonb_array_length(p_data->'options')<>4 or exists(select 1 from jsonb_array_elements_text(p_data->'options') x where length(trim(x)) not between 1 and 500) then raise exception 'invalid_options'; end if;
  if coalesce((p_data->>'approved')::boolean,false) and length(trim(coalesce(p_data->>'reference','')))<5 then raise exception 'reference_required'; end if;
  if p_data->>'id' is not null then
   update regisa_private.questions set prompt=p_data->>'prompt',target=p_data->>'target',options=p_data->'options',correct=(p_data->>'correct')::int,reference=coalesce(p_data->>'reference',''),approved=coalesce((p_data->>'approved')::boolean,false) where id=(p_data->>'id')::uuid returning id into qid;
  else
   insert into regisa_private.questions(target,prompt,options,correct,reference,approved) values(p_data->>'target',p_data->>'prompt',p_data->'options',(p_data->>'correct')::int,coalesce(p_data->>'reference',''),coalesce((p_data->>'approved')::boolean,false)) returning id into qid;
  end if;
  if qid is null then raise exception 'question_not_found'; end if; return jsonb_build_object('id',qid);
 elsif p_action='save_program' then
  if not isadmin then raise exception 'forbidden'; end if;
  select * into pr from public.regisa_programs where target=p_data->>'target' for update;
  if not found then raise exception 'program_not_found'; end if;
  if coalesce((p_data->>'enabled')::boolean,false) and ((select count(*) from regisa_private.questions where approved and target='core')<floor(pr.question_count/2.0) or (select count(*) from regisa_private.questions where approved and target=pr.target)<ceil(pr.question_count/2.0)) then raise exception 'insufficient_approved_bank'; end if;
  update public.regisa_programs set price_cents=(p_data->>'price_cents')::bigint,renewal_cents=(p_data->>'renewal_cents')::bigint,enabled=coalesce((p_data->>'enabled')::boolean,false) where target=pr.target;
  return jsonb_build_object('ok',true);
 elsif p_action='lead' then
  if (select count(*) from public.regisa_institution_leads where user_id=actor and created_at>now()-interval '1 day')>=2 then raise exception 'lead_limit'; end if;
  insert into public.regisa_institution_leads(user_id,institution,contact_name,email,message) values(actor,p_data->>'institution',p_data->>'contact_name',p_data->>'email',p_data->>'message');
  return jsonb_build_object('ok',true);
 elsif p_action='lead_state' then
  if not isstaff then raise exception 'forbidden'; end if;
  update public.regisa_institution_leads set status=p_data->>'status' where id=(p_data->>'id')::uuid; return jsonb_build_object('ok',true);
 end if;
 aid:=(p_data->>'application_id')::uuid;
 select * into a from public.regisa_applications where id=aid for update;
 if not found then raise exception 'not_found'; end if;
 if p_action in ('practical','issue','revoke') then
  if not isstaff or a.user_id=actor then raise exception 'forbidden'; end if;
 else
  if a.user_id<>actor then raise exception 'forbidden'; end if;
 end if;
 if p_action='revoke' then
  if not isadmin or length(trim(coalesce(p_data->>'note','')))<10 then raise exception 'forbidden'; end if;
  update public.regisa_credentials set revoked_at=now() where application_id=aid and kind='competency' and revoked_at is null returning * into c;
  if not found then raise exception 'not_found'; end if;
  insert into public.regisa_audit(application_id,actor_id,new_status,note) values(aid,actor,'credential_revoked',p_data->>'note'); return jsonb_build_object('id',c.id);
 end if;
 if a.status<>'admitted' then raise exception 'not_admitted'; end if;
 select * into pr from public.regisa_programs where target=a.target;
 if p_action='order' then
  if not pr.enabled or (select count(*) from regisa_private.questions where approved and target='core')<floor(pr.question_count/2.0) or (select count(*) from regisa_private.questions where approved and target=a.target)<ceil(pr.question_count/2.0) then raise exception 'program_not_open'; end if;
  if exists(select 1 from public.regisa_credentials c join public.regisa_applications olda on olda.id=c.application_id where c.user_id=actor and olda.target=a.target and c.kind='competency' and c.revoked_at is null and c.expires_at>now()+interval '90 days') or exists(select 1 from public.regisa_credentials where application_id=aid and kind='competency') then raise exception 'already_certified'; end if;
  update public.regisa_orders set status='expired' where application_id=aid and status in ('creating','checkout') and expires_at<=now();
  select * into o from public.regisa_orders where application_id=aid and status in ('creating','checkout','paid','review') order by created_at desc limit 1;
  if not found then
   insert into public.regisa_orders(application_id,user_id,amount_cents) values(aid,actor,case when exists(select 1 from public.regisa_credentials c join public.regisa_applications olda on olda.id=c.application_id where c.user_id=actor and olda.target=a.target and c.kind='competency' and c.revoked_at is null and c.expires_at<=now()+interval '90 days') then pr.renewal_cents else pr.price_cents end) returning * into o;
  end if;
  return to_jsonb(o);
 end if;
 select * into o from public.regisa_orders where application_id=aid and status='paid' order by paid_at desc limit 1;
 if not found then raise exception 'payment_required'; end if;
 select * into t from public.regisa_attempts where order_id=o.id;
 if p_action='start' then
  if t.id is null then
   if (select count(*) from regisa_private.questions where approved and target='core')<floor(pr.question_count/2.0) or (select count(*) from regisa_private.questions where approved and target=a.target)<ceil(pr.question_count/2.0) then raise exception 'bank_unavailable'; end if;
   insert into public.regisa_attempts(application_id,user_id,order_id,deadline,passing_percent) values(aid,actor,o.id,now()+make_interval(mins=>pr.duration_minutes),pr.passing_percent) returning * into t;
   insert into regisa_private.attempt_questions(attempt_id,position,prompt,options,correct)
   select t.id,row_number() over(order by random()),q.prompt,q.options,q.correct from (
     (select * from regisa_private.questions where approved and target=a.target order by random() limit ceil(pr.question_count/2.0)::int)
     union all
     (select * from regisa_private.questions where approved and target='core' order by random() limit floor(pr.question_count/2.0)::int)
   ) q;
   select count(*) into n from regisa_private.attempt_questions where attempt_id=t.id;
   if n<>pr.question_count then raise exception 'bank_unavailable'; end if;
  end if;
  if t.status='in_progress' and t.deadline<=now() then update public.regisa_attempts set status='expired',submitted_at=now() where id=t.id returning * into t; end if;
  return jsonb_build_object('attempt',to_jsonb(t),'questions',case when t.status='in_progress' then (select jsonb_agg(jsonb_build_object('position',position,'prompt',prompt,'options',options) order by position) from regisa_private.attempt_questions where attempt_id=t.id) else '[]'::jsonb end);
 elsif p_action='submit' then
  if t.id is null or t.status<>'in_progress' then raise exception 'attempt_not_open'; end if;
  if t.deadline<=now() then update public.regisa_attempts set status='expired',submitted_at=now() where id=t.id; return jsonb_build_object('status','expired'); end if;
  answer_array:=p_data->'answers';
  select count(*) into n from regisa_private.attempt_questions where attempt_id=t.id;
  if jsonb_typeof(answer_array)<>'array' or jsonb_array_length(answer_array)<>n or exists(select 1 from jsonb_array_elements_text(answer_array) x where x not in ('0','1','2','3') or x is null) then raise exception 'invalid_answers'; end if;
  select floor(100.0*count(*) filter(where correct=(answer_array->>(position-1))::int)/n)::int into score_n from regisa_private.attempt_questions where attempt_id=t.id;
  update public.regisa_attempts set score=score_n,status=case when score_n>=t.passing_percent then 'passed' else 'failed' end,submitted_at=now() where id=t.id returning * into t;
  insert into public.regisa_audit(application_id,actor_id,new_status,note) values(aid,actor,'exam_'||t.status,'Puntaje: '||score_n); return jsonb_build_object('status',t.status,'score',score_n);
 end if;
 if t.id is null or t.status<>'passed' then raise exception 'exam_not_passed'; end if;
 if p_action='practical' then
  if exists(select 1 from public.regisa_credentials where application_id=aid and kind='competency') then raise exception 'already_issued'; end if;
  insert into public.regisa_practical(application_id,evaluator_id,result,evidence) values(aid,actor,p_data->>'result',p_data->>'evidence')
  on conflict(application_id) do update set evaluator_id=actor,result=excluded.result,evidence=excluded.evidence,evaluated_at=now();
  insert into public.regisa_audit(application_id,actor_id,new_status,note) values(aid,actor,'practical_'||(p_data->>'result'),p_data->>'evidence'); return jsonb_build_object('ok',true);
 elsif p_action='issue' then
  if not isadmin or length(trim(coalesce(p_data->>'note','')))<10 then raise exception 'approval_required'; end if;
  select * into practical from public.regisa_practical where application_id=aid and result='passed';
  if not found then raise exception 'practical_not_passed'; end if;
  insert into public.regisa_credentials(user_id,application_id,title,kind,expires_at,issued_by,holder_name) values(a.user_id,aid,pr.title,'competency',now()+make_interval(months=>pr.validity_months),actor,a.full_name) returning * into c;
  insert into public.regisa_audit(application_id,actor_id,new_status,note) values(aid,actor,'credential_issued',p_data->>'note'); return jsonb_build_object('id',c.id,'code',c.code);
 end if;
 raise exception 'invalid_action';
end $$;
create function public.regisa_commercial(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$ select regisa_private.commercial(p_action,p_data) $$;
revoke all on function regisa_private.admin(),regisa_private.commercial(text,jsonb),public.regisa_commercial(text,jsonb) from public,anon,authenticated;
grant execute on function regisa_private.admin(),regisa_private.commercial(text,jsonb),public.regisa_commercial(text,jsonb) to authenticated;
-- Provider settlement only accessible from service role; disputed credentials are suspended pending review.
create function public.regisa_provider_event(p_order uuid,p_payment text,p_amount bigint,p_collector text,p_state text,p_refund bigint) returns text language plpgsql security invoker set search_path='' as $$
declare o public.regisa_orders; aid uuid;
begin
 select application_id into aid from public.regisa_orders where id=p_order;
 perform 1 from public.regisa_applications where id=aid for update;
 select * into o from public.regisa_orders where id=p_order for update;
 if not found or o.collector_id is distinct from p_collector or o.amount_cents<>p_amount or o.preference_id is null or p_payment !~ '^[0-9]{1,24}$' or p_refund<0 or p_refund>p_amount then raise exception 'provider_mismatch'; end if;
 if o.payment_id is not null and o.payment_id<>p_payment then return 'review_duplicate'; end if;
 if p_refund>0 or p_state in ('refunded','charged_back','in_mediation') then
  update public.regisa_orders set status='review',payment_id=p_payment where id=o.id;
  -- A financial dispute blocks issuance and suspends verification pending administrative review.
  insert into public.regisa_audit(application_id,new_status,note) values(o.application_id,'payment_review','Reversión o disputa del proveedor'); return 'review';
 elsif p_state='approved' and o.status='checkout' then
  update public.regisa_orders set status='paid',payment_id=p_payment,paid_at=now() where id=o.id;
  insert into public.regisa_audit(application_id,new_status,note) values(o.application_id,'payment_confirmed','Pago conciliado por proveedor'); return 'paid';
 elsif p_state='approved' and o.status='expired' then update public.regisa_orders set status='review',payment_id=p_payment where id=o.id; return 'review_late';
 elsif p_state='approved' and o.status='paid' then return 'already_paid'; end if;
 return 'no_change';
end $$;
revoke all on function public.regisa_provider_event(uuid,text,bigint,text,text,bigint) from public,anon,authenticated;
grant execute on function public.regisa_provider_event(uuid,text,bigint,text,text,bigint) to service_role;
grant all on public.regisa_orders,public.regisa_attempts,public.regisa_applications,public.regisa_credentials,public.regisa_audit to service_role;

create function regisa_private.guard_issued_application() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status is distinct from new.status and exists(select 1 from public.regisa_credentials where application_id=old.id and kind='competency' and revoked_at is null) then raise exception 'credential_must_be_revoked_first'; end if;
 return new;
end $$;
revoke all on function regisa_private.guard_issued_application() from public,anon,authenticated;
create trigger regisa_guard_issued before update on public.regisa_applications for each row execute function regisa_private.guard_issued_application();

-- Draft question seed was installed privately; never publish exam answer keys in a public repository.
create or replace function regisa_private.lookup(p_code uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(
 (select jsonb_build_object('found',true,'status',case when revoked_at is not null then 'revoked' when exists(select 1 from public.regisa_orders o where o.application_id=regisa_credentials.application_id and o.status='review' and o.payment_id is not null) then 'suspended' when expires_at is not null and expires_at<=now() then 'expired' else 'valid' end,'title',title,'kind',kind,'issuer','REGISA','issued_at',issued_at,'expires_at',expires_at) from public.regisa_credentials where code=p_code),
 (select jsonb_build_object('found',true,'status',case when revoked_at is not null then 'revoked' else 'valid' end,'title',course_title,'kind','training','issuer','ACSA','issued_at',issued_at,'hours',hours) from public.acsa_certificates where code=p_code),
 (select jsonb_build_object('found',true,'status',case d->>'status' when 'issued' then 'valid' when 'revoked' then 'revoked' else 'suspended' end,'title',d->>'course_title','kind','training','issuer','ACSA','issued_at',d->'issued_at','hours',d->'hours') from (select public.acsa_gda_verify(p_code) d) x where d->>'status' in ('issued','revoked','suspended')),
 jsonb_build_object('found',false))
$$;
