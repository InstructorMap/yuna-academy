begin;
alter table public.acsa_neural_settings add column training_open boolean not null default false;
create table public.acsa_neural_sessions (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id),
 scenario text not null default 'daniel-trauma-v1', revision text not null default 'neural-e3-v1',
 consent_version text not null check(consent_version='training-v1'), created_at timestamptz not null default now(), closed_at timestamptz
);
create table public.acsa_neural_turns(
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.acsa_neural_sessions(id),
 agent text not null check(agent in ('apollo','sophia','daniel')), question text not null check(length(trim(question)) between 1 and 600),
 answer text not null check(length(trim(answer)) between 1 and 1600), engine text not null check(engine in ('local','gemini')),
 topic text not null check(length(topic)<=80), case_second integer not null check(case_second between 0 and 600), created_at timestamptz not null default now()
);
create index acsa_neural_turns_session on public.acsa_neural_turns(session_id,created_at);
alter table public.acsa_neural_feedback alter column trainer_slot drop not null;
alter table public.acsa_neural_feedback add column turn_id uuid references public.acsa_neural_turns(id), add column origin text not null default 'trainer' check(origin in ('trainer','director')), add constraint acsa_neural_feedback_slot_origin_check check((origin='trainer' and trainer_slot is not null) or (origin='director' and trainer_slot is null));
create table public.acsa_neural_review_queue(
 feedback_id uuid primary key references public.acsa_neural_feedback(id), route text not null check(route in ('ARGOS','ATLAS','ORION')),
 priority text not null check(priority in ('urgent','normal')), state text not null default 'queued' check(state in ('queued','reviewed')),
 reviewer_id uuid references auth.users(id), review_note text, reviewed_at timestamptz
);
alter table public.acsa_neural_sessions enable row level security;
alter table public.acsa_neural_turns enable row level security;
alter table public.acsa_neural_review_queue enable row level security;
revoke all on public.acsa_neural_sessions,public.acsa_neural_turns,public.acsa_neural_review_queue from public,anon,authenticated;
grant select,insert,update on public.acsa_neural_sessions,public.acsa_neural_turns,public.acsa_neural_review_queue to service_role;
create function public.acsa_neural_training_access(p_user uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('director',exists(select 1 from public.acsa_admins where user_id=p_user) or exists(select 1 from public.acsa_staff_roles where user_id=p_user and active and role='director'),'slot',(select slot from public.acsa_neural_slots where trainer_id=p_user),'open',(select training_open from public.acsa_neural_settings where singleton));
$$;
create function public.acsa_neural_start(p_user uuid) returns uuid language plpgsql security invoker set search_path='' as $$
declare a jsonb; s uuid;
begin
 a:=public.acsa_neural_training_access(p_user);
 if not ((a->>'director')::boolean or ((a->>'open')::boolean and a->>'slot' is not null)) then raise exception 'Forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 if (select count(*) from public.acsa_neural_sessions where owner_id=p_user and created_at>now()-interval '1 day')>=20 then raise exception 'Session limit';end if;
 update public.acsa_neural_sessions set closed_at=now() where owner_id=p_user and closed_at is null;
 insert into public.acsa_neural_sessions(owner_id,consent_version) values(p_user,'training-v1') returning id into s;return s;
end $$;
create function public.acsa_neural_save_turn(p_user uuid,p_session uuid,p_agent text,p_question text,p_answer text,p_engine text,p_topic text,p_second integer) returns uuid language plpgsql security invoker set search_path='' as $$
declare a jsonb; t uuid;
begin
 a:=public.acsa_neural_training_access(p_user);
 if not ((a->>'director')::boolean or ((a->>'open')::boolean and a->>'slot' is not null)) then raise exception 'Forbidden';end if;
 perform 1 from public.acsa_neural_sessions where id=p_session and owner_id=p_user and closed_at is null for update;
 if not found then raise exception 'Session unavailable';end if;
 if (select count(*) from public.acsa_neural_turns where session_id=p_session)>=100 then raise exception 'Turn limit';end if;
 insert into public.acsa_neural_turns(session_id,agent,question,answer,engine,topic,case_second) values(p_session,p_agent,p_question,p_answer,p_engine,p_topic,p_second) returning id into t;return t;
end $$;
create function public.acsa_neural_submit_feedback(p_user uuid,p_turn uuid,p_dimension text,p_observation text,p_change text,p_critical boolean) returns uuid language plpgsql security invoker set search_path='' as $$
declare a jsonb; t record; f uuid; director boolean; slot_no smallint;
begin
 a:=public.acsa_neural_training_access(p_user);director:=(a->>'director')::boolean;slot_no:=(a->>'slot')::smallint;
 if not (director or ((a->>'open')::boolean and slot_no is not null)) then raise exception 'Forbidden';end if;
 select v.*,s.revision,s.scenario into t from public.acsa_neural_turns v join public.acsa_neural_sessions s on s.id=v.session_id where v.id=p_turn and s.owner_id=p_user;
 if not found then raise exception 'Turn unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,1));
 if (select count(*) from public.acsa_neural_feedback where trainer_id=p_user and created_at>now()-interval '1 day')>=100 then raise exception 'Feedback limit';end if;
 insert into public.acsa_neural_feedback(trainer_slot,trainer_id,agent,agent_revision,scenario_id,dimension,observation,suggested_change,turn_id,origin) values(case when director then null else slot_no end,p_user,t.agent,t.revision,t.scenario,p_dimension,p_observation,p_change,p_turn,case when director then 'director' else 'trainer' end) returning id into f;
 insert into public.acsa_neural_review_queue(feedback_id,route,priority) values(f,case when p_critical or p_dimension='safety' then 'ARGOS' when p_dimension='clinical_accuracy' then 'ATLAS' else 'ORION' end,case when p_critical or p_dimension='safety' then 'urgent' else 'normal' end);
 return f;
end $$;
create function public.acsa_neural_queue_review(p_user uuid,p_feedback uuid,p_note text,p_accept boolean) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not (public.acsa_neural_training_access(p_user)->>'director')::boolean or length(trim(coalesce(p_note,''))) not between 10 and 2000 then raise exception 'Forbidden or invalid note';end if;
 update public.acsa_neural_review_queue set state='reviewed',reviewer_id=p_user,review_note=p_note,reviewed_at=now() where feedback_id=p_feedback and state='queued';
 if not found then raise exception 'Already reviewed';end if;
 update public.acsa_neural_feedback set status=case when p_accept then 'reviewing' else 'rejected' end where id=p_feedback;
end $$;
revoke all on function public.acsa_neural_training_access(uuid),public.acsa_neural_start(uuid),public.acsa_neural_save_turn(uuid,uuid,text,text,text,text,text,integer),public.acsa_neural_submit_feedback(uuid,uuid,text,text,text,boolean),public.acsa_neural_queue_review(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.acsa_neural_training_access(uuid),public.acsa_neural_start(uuid),public.acsa_neural_save_turn(uuid,uuid,text,text,text,text,text,integer),public.acsa_neural_submit_feedback(uuid,uuid,text,text,text,boolean),public.acsa_neural_queue_review(uuid,uuid,text,boolean) to service_role;
commit;