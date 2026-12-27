-- REGISA independent catalog; no student data changes. Existing health core preserved.
create table public.regisa_profile_catalog (
 target text primary key check (target ~ '^[a-z][a-z0-9_]{2,63}$'),
 discipline text not null check(length(trim(discipline)) between 3 and 100),
 title text not null check(length(trim(title)) between 3 and 180),
 kind text not null check(kind in ('core','specialty')),
 core_target text references public.regisa_profile_catalog(target) on delete restrict,
 intake_open boolean not null default false,
 unique(target,core_target),
 check ((kind='core' and core_target is null and not intake_open) or (kind='specialty' and core_target is not null and core_target<>target))
);
alter table public.regisa_profile_catalog enable row level security;
revoke all on public.regisa_profile_catalog from public,anon,authenticated;
grant select on public.regisa_profile_catalog to anon,authenticated;
create policy regisa_catalog_read on public.regisa_profile_catalog for select to anon,authenticated using (true);

insert into public.regisa_profile_catalog(target,discipline,title,kind) values
('core','Salud y emergencias','Base común de salud y emergencias','core'),
('core_security','Seguridad y protección civil','Base común de seguridad y protección civil','core'),
('core_education','Educación y formación','Base común de educación y formación','core'),
('core_forensics','Criminalística y ciencias forenses','Base común de criminalística y ciencias forenses','core'),
('core_technology','Tecnología e informática','Base común de tecnología e informática','core'),
('core_trades','Oficios y especialidades técnicas','Base común de oficios y especialidades técnicas','core'),
('core_management','Administración y gestión','Base común de administración y gestión','core'),
('core_sports','Deportes y actividad física','Base común de deportes y actividad física','core');
insert into public.regisa_profile_catalog(target,discipline,title,kind,core_target,intake_open)
select target,'Salud y emergencias',title,'specialty','core',true from public.regisa_programs;
insert into public.regisa_profile_catalog(target,discipline,title,kind,core_target,intake_open) values
('risk_prevention','Seguridad y protección civil','Prevención y gestión de riesgos','specialty','core_security',false),
('civil_protection','Seguridad y protección civil','Coordinación de protección civil','specialty','core_security',false),
('training_instruction','Educación y formación','Formación e instrucción','specialty','core_education',false),
('technical_forensics','Criminalística y ciencias forenses','Conocimientos técnicos en criminalística','specialty','core_forensics',false),
('digital_tools','Tecnología e informática','Competencias digitales','specialty','core_technology',false),
('technical_trades','Oficios y especialidades técnicas','Competencias técnicas y operativas','specialty','core_trades',false),
('administrative_management','Administración y gestión','Gestión administrativa','specialty','core_management',false),
('physical_activity','Deportes y actividad física','Actividad física y coordinación deportiva','specialty','core_sports',false);
alter table public.regisa_programs add column core_target text not null default 'core';
alter table public.regisa_programs add constraint regisa_program_catalog_fk foreign key(target,core_target) references public.regisa_profile_catalog(target,core_target) on delete restrict;
alter table public.regisa_applications add constraint regisa_application_program_fk foreign key(target) references public.regisa_programs(target) on delete restrict;
alter table regisa_private.questions add constraint regisa_question_catalog_fk foreign key(target) references public.regisa_profile_catalog(target) on delete restrict;
alter table public.regisa_programs drop constraint regisa_programs_target_check;
alter table public.regisa_applications drop constraint regisa_applications_target_check;
alter table regisa_private.questions drop constraint questions_target_check;
-- Existing owner/consent insert policy remains; planned profiles cannot accept applications.
create policy regisa_app_intake_open on public.regisa_applications as restrictive for insert to authenticated
with check (exists(select 1 from public.regisa_profile_catalog p where p.target=regisa_applications.target and p.kind='specialty' and p.intake_open));
-- Preserve previous commercial state machine, use per-discipline core rather than medical common questions.
CREATE OR REPLACE FUNCTION regisa_private.commercial(p_action text, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); a public.regisa_applications; pr public.regisa_programs; o public.regisa_orders; t public.regisa_attempts; practical public.regisa_practical; c public.regisa_credentials; aid uuid; n int; score_n int; qid uuid; isadmin boolean; isstaff boolean; answer_array jsonb;
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'authentication_required'; end if;
 select exists(select 1 from public.regisa_staff where user_id=actor and active),exists(select 1 from public.regisa_staff where user_id=actor and active and role='admin') into isstaff,isadmin;
 if p_action='admin_catalog' then
  if not isadmin then raise exception 'forbidden'; end if;
  return jsonb_build_object('programs',(select jsonb_agg(to_jsonb(p) || jsonb_build_object('approved_questions',(select count(*) from regisa_private.questions q where q.approved and q.target in (p.core_target,p.target)),'specialty_questions',(select count(*) from regisa_private.questions q where q.approved and q.target=p.target))) from public.regisa_programs p),'questions',(select coalesce(jsonb_agg(to_jsonb(q) order by created_at desc),'[]'::jsonb) from regisa_private.questions q));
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
  if coalesce((p_data->>'enabled')::boolean,false) and not exists(select 1 from public.regisa_profile_catalog pc where pc.target=pr.target and pc.kind='specialty' and pc.intake_open) then raise exception 'profile_not_open'; end if;
  if coalesce((p_data->>'enabled')::boolean,false) and ((select count(*) from regisa_private.questions where approved and target=pr.core_target)<floor(pr.question_count/2.0) or (select count(*) from regisa_private.questions where approved and target=pr.target)<ceil(pr.question_count/2.0)) then raise exception 'insufficient_approved_bank'; end if;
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
  if not pr.enabled or (select count(*) from regisa_private.questions where approved and target=pr.core_target)<floor(pr.question_count/2.0) or (select count(*) from regisa_private.questions where approved and target=a.target)<ceil(pr.question_count/2.0) then raise exception 'program_not_open'; end if;
  if exists(select 1 from public.regisa_credentials existing_cred join public.regisa_applications olda on olda.id=existing_cred.application_id where existing_cred.user_id=actor and olda.target=a.target and existing_cred.kind='competency' and existing_cred.revoked_at is null and existing_cred.expires_at>now()+interval '90 days') or exists(select 1 from public.regisa_credentials where application_id=aid and kind='competency') then raise exception 'already_certified'; end if;
  update public.regisa_orders set status='expired' where application_id=aid and status in ('creating','checkout') and expires_at<=now();
  select * into o from public.regisa_orders where application_id=aid and status in ('creating','checkout','paid','review') order by created_at desc limit 1;
  if not found then
   insert into public.regisa_orders(application_id,user_id,amount_cents) values(aid,actor,case when exists(select 1 from public.regisa_credentials existing_cred join public.regisa_applications olda on olda.id=existing_cred.application_id where existing_cred.user_id=actor and olda.target=a.target and existing_cred.kind='competency' and existing_cred.revoked_at is null and existing_cred.expires_at<=now()+interval '90 days') then pr.renewal_cents else pr.price_cents end) returning * into o;
  end if;
  return to_jsonb(o);
 end if;
 select * into o from public.regisa_orders where application_id=aid and status='paid' order by paid_at desc limit 1;
 if not found then raise exception 'payment_required'; end if;
 select * into t from public.regisa_attempts where order_id=o.id;
 if p_action='start' then
  if t.id is null then
   if (select count(*) from regisa_private.questions where approved and target=pr.core_target)<floor(pr.question_count/2.0) or (select count(*) from regisa_private.questions where approved and target=a.target)<ceil(pr.question_count/2.0) then raise exception 'bank_unavailable'; end if;
   insert into public.regisa_attempts(application_id,user_id,order_id,deadline,passing_percent) values(aid,actor,o.id,now()+make_interval(mins=>pr.duration_minutes),pr.passing_percent) returning * into t;
   insert into regisa_private.attempt_questions(attempt_id,position,prompt,options,correct)
   select t.id,row_number() over(order by random()),q.prompt,q.options,q.correct from (
     (select * from regisa_private.questions where approved and target=a.target order by random() limit ceil(pr.question_count/2.0)::int)
     union all
     (select * from regisa_private.questions where approved and target=pr.core_target order by random() limit floor(pr.question_count/2.0)::int)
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
end $function$
;
-- Strict verifier for the independent portal; legacy verifier untouched for existing QR.
create function regisa_private.lookup_own(p_code uuid) returns jsonb language sql stable security definer set search_path='' as $f$
 select coalesce((select jsonb_build_object('found',true,'status',case when revoked_at is not null then 'revoked' when exists(select 1 from public.regisa_orders o where o.application_id=regisa_credentials.application_id and o.status='review' and o.payment_id is not null) then 'suspended' when expires_at is not null and expires_at<=now() then 'expired' else 'valid' end,'title',title,'kind',kind,'issuer','REGISA','issued_at',issued_at,'expires_at',expires_at) from public.regisa_credentials where code=p_code),jsonb_build_object('found',false))
$f$;
revoke all on function regisa_private.lookup_own(uuid) from public;
grant execute on function regisa_private.lookup_own(uuid) to anon,authenticated;
create function public.regisa_verify_own(p_code uuid) returns jsonb language sql stable set search_path='' as $f$ select regisa_private.lookup_own(p_code) $f$;
revoke all on function public.regisa_verify_own(uuid) from public;
grant execute on function public.regisa_verify_own(uuid) to anon,authenticated;
