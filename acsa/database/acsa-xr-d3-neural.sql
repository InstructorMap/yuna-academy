-- Additive D3 extension. Existing default Neural Lab start, review queue, rubric,
-- original runtime lookup, training gates, version activation and withdrawal stay unchanged.
begin;
create function public.acsa_neural_start_xr(p_user uuid,p_scenario text) returns uuid
language plpgsql security invoker set search_path='' as $$
declare s uuid;
begin
 if p_scenario is null or p_scenario !~ '^(hemorrhage|airway|respiratory|cardiac|neuro|shock|metabolic|toxic|thermal|trauma)-[1-5]$' then raise exception 'Unknown case';end if;
 s:=public.acsa_neural_start(p_user);
 update public.acsa_neural_sessions set scenario=p_scenario,revision='xr-d3-v1' where id=s and owner_id=p_user;
 return s;
end $$;
revoke all on function public.acsa_neural_start_xr(uuid,text) from public,anon,authenticated;
grant execute on function public.acsa_neural_start_xr(uuid,text) to service_role;

-- Only exact matches against the approved, independently reviewed, activated variant.
-- The original default case remains on acsa_xr_reviewed_reply.
create function public.acsa_xr_library_reviewed_reply(p_scenario text,p_agent text,p_topic text,p_question_hash text,p_answer_hash text)
returns text language sql stable security definer set search_path='' as $$
 select r.proposal from acsa_internal.lab_ready r
 join acsa_internal.lab_trials x on x.proposal=r.id and x.candidate=r.proposal and x.baseline=r.answer and x.source_digest=r.sha256
 where auth.uid() is not null and (
   exists(select 1 from public.acsa_admins where user_id=auth.uid()) or
   exists(select 1 from public.acsa_staff_roles where user_id=auth.uid() and role='director' and active) or
   exists(select 1 from public.acsa_instructor_assignments where user_id=auth.uid() and course_id='paramedico' and active) or
   exists(select 1 from public.acsa_enrollments where user_id=auth.uid() and course_id='paramedico' and status='active')
 )
 and p_scenario ~ '^(hemorrhage|airway|respiratory|cardiac|neuro|shock|metabolic|toxic|thermal|trauma)-[1-5]$'
 and p_agent in ('apollo','sophia','daniel') and r.scenario=p_scenario and r.base_revision='xr-d3-v1'
 and r.agent=p_agent and r.topic is not distinct from p_topic and r.engine='local'
 and x.activated_at is not null and x.withdrawn_at is null and x.verdict
 and encode(sha256(convert_to(trim(r.question),'UTF8')),'hex')=p_question_hash
 and encode(sha256(convert_to(r.answer,'UTF8')),'hex')=p_answer_hash
 order by x.activated_at desc,r.id limit 1
$$;
revoke all on function public.acsa_xr_library_reviewed_reply(text,text,text,text,text) from public,anon;
grant execute on function public.acsa_xr_library_reviewed_reply(text,text,text,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
