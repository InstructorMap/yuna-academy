begin;
alter table public.acsa_neural_evaluations add column turn_id uuid references public.acsa_neural_turns(id);
create unique index acsa_neural_eval_turn_rubric on public.acsa_neural_evaluations(turn_id,evaluator_id,rubric_revision) where turn_id is not null;
create table public.acsa_neural_proposals(
 id uuid primary key default gen_random_uuid(), feedback_id uuid not null unique references public.acsa_neural_feedback(id),
 agent text not null check(agent in ('apollo','sophia','daniel')), base_revision text not null,
 kind text not null check(kind in ('communication','clinical','simulation','pedagogy')),
 proposal text not null check(length(trim(proposal)) between 10 and 4000),
 source_id uuid references public.acsa_neural_sources(id), test_plan text not null check(length(trim(test_plan)) between 10 and 4000),
 state text not null default 'candidate' check(state in ('candidate','reviewed','rejected','withdrawn')),
 author_id uuid not null references auth.users(id), reviewer_id uuid references auth.users(id), review_note text, created_at timestamptz not null default now(), reviewed_at timestamptz
);
alter table public.acsa_neural_proposals enable row level security;
revoke all on public.acsa_neural_proposals from public,anon,authenticated;
grant select,insert,update on public.acsa_neural_proposals to service_role;
create table public.acsa_neural_readiness(
 gate text primary key check(gate in ('browser','auth','pdf','voice','provider','research_protocol','arm')),
 confirmed boolean not null default false, note text, actor uuid references auth.users(id), checked_at timestamptz
);
insert into public.acsa_neural_readiness(gate) values('browser'),('auth'),('pdf'),('voice'),('provider'),('research_protocol'),('arm');
alter table public.acsa_neural_readiness enable row level security;
revoke all on public.acsa_neural_readiness from public,anon,authenticated;
grant select,update on public.acsa_neural_readiness to service_role;
create function public.acsa_neural_evaluate(p_actor uuid,p_turn uuid,p_accuracy integer,p_safety integer,p_reasoning integer,p_communication integer,p_consistency integer,p_critical boolean,p_note text) returns uuid language plpgsql security invoker set search_path='' as $$
declare a jsonb; t record; e uuid;
begin
 a:=public.acsa_neural_training_access(p_actor);
 if not ((a->>'director')::boolean or ((a->>'open')::boolean and a->>'slot' is not null)) then raise exception 'Forbidden';end if;
 select v.*,s.revision,s.owner_id,s.scenario into t from public.acsa_neural_turns v join public.acsa_neural_sessions s on s.id=v.session_id where v.id=p_turn;
 if not found or t.owner_id=p_actor or length(trim(coalesce(p_note,''))) not between 10 and 2000 then raise exception 'Independent evaluation required';end if;
 insert into public.acsa_neural_evaluations(agent,agent_revision,rubric_revision,case_id,evaluator_id,clinical_accuracy,safety,reasoning,communication,consistency,critical_error,rationale,turn_id)
 values(t.agent,t.revision,'rubric-v1',t.id::text,p_actor,p_accuracy,p_safety,p_reasoning,p_communication,p_consistency,p_critical,p_note,t.id) returning id into e;
 return e;
end $$;
create function public.acsa_neural_evolution() returns jsonb language sql stable security invoker set search_path='' as $$
 with agents as (select unnest(array['apollo','sophia','daniel']) id), per_turn as (
 select agent,agent_revision,turn_id,count(distinct evaluator_id) reviewers,avg(weighted_score) score,bool_or(critical_error) critical,
 avg(clinical_accuracy) accuracy,avg(safety) safety,avg(reasoning) reasoning,avg(communication) communication,avg(consistency) consistency
 from public.acsa_neural_evaluations where rubric_revision='rubric-v1' and turn_id is not null and agent_revision='neural-e3-v1' group by agent,agent_revision,turn_id
 ), agg as (
 select agent,count(*) reviewed_turns,count(*) filter(where reviewers>=2) paired_turns,coalesce(bool_or(critical),false) critical,
 round(avg(score) filter(where reviewers>=2),1) score,round(avg(accuracy) filter(where reviewers>=2),1) accuracy,round(avg(safety) filter(where reviewers>=2),1) safety,round(avg(reasoning) filter(where reviewers>=2),1) reasoning,round(avg(communication) filter(where reviewers>=2),1) communication,round(avg(consistency) filter(where reviewers>=2),1) consistency
 from per_turn group by agent
 )
 select jsonb_build_object('revision','neural-e3-v1','rubric','rubric-v1','agents',(select jsonb_agg(jsonb_build_object('id',a.id,'reviewed_turns',coalesce(g.reviewed_turns,0),'paired_turns',coalesce(g.paired_turns,0),'critical',coalesce(g.critical,false),'score',case when g.paired_turns>=3 and not g.critical then g.score end,'dimensions',case when g.paired_turns>=3 and not g.critical then jsonb_build_array(g.accuracy,g.safety,g.reasoning,g.communication,g.consistency) end,'ratings',(select count(*) from public.acsa_neural_evaluations v where v.agent=a.id and v.agent_revision='neural-e3-v1' and v.rubric_revision='rubric-v1' and v.turn_id is not null)) order by a.id) from agents a left join agg g on g.agent=a.id),'gates',(select jsonb_agg(jsonb_build_object('gate',gate,'confirmed',confirmed,'note',note,'checked_at',checked_at) order by gate) from public.acsa_neural_readiness),'approved_sources',(select count(*) from public.acsa_neural_sources where review_status='approved'),'candidates',(select count(*) from public.acsa_neural_proposals where state in ('candidate','reviewed')));
$$;
create function public.acsa_neural_propose(p_actor uuid,p_feedback uuid,p_kind text,p_proposal text,p_source uuid,p_test text) returns uuid language plpgsql security invoker set search_path='' as $$
declare f public.acsa_neural_feedback%rowtype; n uuid;
begin
 if not (public.acsa_neural_training_access(p_actor)->>'director')::boolean then raise exception 'Forbidden';end if;
 select * into f from public.acsa_neural_feedback where id=p_feedback and status='reviewing' for update;
 if not found then raise exception 'Feedback not reviewed';end if;
 if p_kind in ('clinical','simulation') and not exists(select 1 from public.acsa_neural_sources where id=p_source and review_status='approved') then raise exception 'Approved evidence required';end if;
 insert into public.acsa_neural_proposals(feedback_id,agent,base_revision,kind,proposal,source_id,test_plan,author_id) values(f.id,f.agent,f.agent_revision,p_kind,p_proposal,p_source,p_test,p_actor) returning id into n;return n;
end $$;
create function public.acsa_neural_proposal_review(p_actor uuid,p_id uuid,p_accept boolean,p_note text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not (public.acsa_neural_training_access(p_actor)->>'director')::boolean or length(trim(coalesce(p_note,''))) not between 10 and 2000 then raise exception 'Forbidden or invalid note';end if;
 update public.acsa_neural_proposals set state=case when p_accept then 'reviewed' else 'rejected' end,reviewer_id=p_actor,review_note=p_note,reviewed_at=now() where id=p_id and state='candidate' and author_id<>p_actor and (not p_accept or kind not in ('clinical','simulation') or exists(select 1 from public.acsa_neural_sources where id=source_id and review_status='approved'));
 if not found then raise exception 'Independent review or evidence required';end if;
end $$;
create function public.acsa_neural_gate(p_actor uuid,p_gate text,p_confirm boolean,p_note text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not (public.acsa_neural_training_access(p_actor)->>'director')::boolean or length(trim(coalesce(p_note,''))) not between 10 and 2000 then raise exception 'Forbidden or invalid note';end if;
 update public.acsa_neural_readiness set confirmed=p_confirm,note=p_note,actor=p_actor,checked_at=now() where gate=p_gate;
 if not found then raise exception 'Unknown gate';end if;
 if not p_confirm then update public.acsa_neural_settings set training_open=false where singleton;end if;
end $$;
create function public.acsa_neural_guard_open() returns trigger language plpgsql security invoker set search_path='' as $$
declare d jsonb;
begin
 if new.training_open and not old.training_open then
 d:=public.acsa_neural_evolution();
 if exists(select 1 from public.acsa_neural_readiness where not confirmed) or (d->>'approved_sources')::int<1 or exists(select 1 from jsonb_array_elements(d->'agents') a where a->>'score' is null or (a->>'critical')::boolean) then raise exception 'Pilot readiness incomplete';end if;
 end if;
 return new;
end $$;
create trigger acsa_neural_guard_open before update of training_open on public.acsa_neural_settings for each row execute function public.acsa_neural_guard_open();
revoke all on function public.acsa_neural_evaluate(uuid,uuid,integer,integer,integer,integer,integer,boolean,text),public.acsa_neural_evolution(),public.acsa_neural_propose(uuid,uuid,text,text,uuid,text),public.acsa_neural_proposal_review(uuid,uuid,boolean,text),public.acsa_neural_gate(uuid,text,boolean,text),public.acsa_neural_guard_open() from public,anon,authenticated;
grant execute on function public.acsa_neural_evaluate(uuid,uuid,integer,integer,integer,integer,integer,boolean,text),public.acsa_neural_evolution(),public.acsa_neural_propose(uuid,uuid,text,text,uuid,text),public.acsa_neural_proposal_review(uuid,uuid,boolean,text),public.acsa_neural_gate(uuid,text,boolean,text),public.acsa_neural_guard_open() to service_role;
commit;