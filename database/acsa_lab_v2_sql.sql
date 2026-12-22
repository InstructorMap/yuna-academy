create table acsa_internal.lab_trials(
 proposal uuid primary key references public.acsa_neural_proposals(id),
 judge uuid not null, flip boolean not null default (random()<0.5),
 candidate text not null, baseline text not null, source_digest text not null,
 verdict boolean, judged_at timestamptz, activated_at timestamptz, activated_by uuid,
 withdrawn_at timestamptz, withdrawn_by uuid);
alter table acsa_internal.lab_trials enable row level security;
revoke all on acsa_internal.lab_trials from public, anon, authenticated;
alter table public.acsa_neural_turns add column lab_revision uuid references public.acsa_neural_proposals(id);
create view acsa_internal.lab_ready as
select p.id,p.agent,p.author_id,p.proposal,p.base_revision,s.scenario,t.topic,t.question,t.answer,t.engine,b.sha256,b.title
from public.acsa_neural_proposals p join public.acsa_neural_feedback f on f.id=p.feedback_id
join public.acsa_neural_turns t on t.id=f.turn_id and t.agent=p.agent
join public.acsa_neural_sessions s on s.id=t.session_id and s.revision=p.base_revision
join public.acsa_neural_sources b on b.id=p.source_id and b.review_status='approved'
where p.state='reviewed' and p.author_id<>p.reviewer_id and f.status in ('reviewing','accepted')
and length(p.proposal)<=1600 and trim(p.proposal)<>trim(t.answer) and t.lab_revision is null and not exists(select from public.acsa_neural_evaluations ev join public.acsa_neural_turns et on et.id=ev.turn_id where ev.critical_error and et.lab_revision=p.id);
revoke all on acsa_internal.lab_ready from public, anon, authenticated;
create function acsa_internal.lab_apply() returns trigger language plpgsql security definer set search_path='' as $$
declare m record;
begin
 new.lab_revision:=null;
 select r.id,r.proposal into m from acsa_internal.lab_ready r
 join acsa_internal.lab_trials x on x.proposal=r.id and x.candidate=r.proposal and x.baseline=r.answer and x.source_digest=r.sha256
 join public.acsa_neural_sessions s on s.id=new.session_id and s.scenario=r.scenario and s.revision=r.base_revision
 where x.activated_at is not null and x.withdrawn_at is null and x.verdict and r.agent=new.agent and r.topic is not distinct from new.topic
 and r.engine=new.engine and trim(r.question)=trim(new.question) and r.answer=new.answer
 order by x.activated_at desc,r.id limit 1;
 if found then new.answer:=m.proposal;new.lab_revision:=m.id;end if;
 return new;
end $$;
revoke all on function acsa_internal.lab_apply() from public,anon,authenticated;
create trigger lab_apply before insert on public.acsa_neural_turns for each row execute function acsa_internal.lab_apply();
create function public.acsa_lab_v2(op text, payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare u uuid:=auth.uid(); a jsonb; k uuid:=(payload->>'id')::uuid; t public.acsa_neural_turns%rowtype; x acsa_internal.lab_trials%rowtype; r record; q tsquery; ref jsonb;
begin
 if u is null then raise exception 'Sign in';end if;
 a:=public.acsa_neural_training_access(u);
 if op='turn' and ((a->>'director')::boolean or ((a->>'open')::boolean and a->>'slot' is not null)) then
 select z.* into strict t from public.acsa_neural_turns z join public.acsa_neural_sessions s on s.id=z.session_id where z.id=k and s.owner_id=u;
 q:=websearch_to_tsquery('spanish',left(t.question,400));
 select jsonb_build_object('title',b.title,'page',p.page_no,'excerpt',left(p.body,320)) into ref
 from public.acsa_neural_pages p join public.acsa_neural_sources b on b.id=p.source_id
 where b.review_status='approved' and p.search_vector @@ q order by ts_rank(p.search_vector,q) desc,p.page_no limit 1;
 return jsonb_build_object('answer',t.answer,'version',t.lab_revision,'source',(select title from acsa_internal.lab_ready where id=t.lab_revision),'reference',ref);
 end if;
 if (a->>'director')::boolean is not true then raise exception 'Restricted';end if;
 if op='stats' then
 return jsonb_build_object('slots',(select count(trainer_id) from public.acsa_neural_slots),
 'scores',(select coalesce(jsonb_agg(j),'[]') from (select e.agent,d.days,count(*) n,round(avg(e.weighted_score)::numeric,1) score,count(*) filter(where e.critical_error) critical,count(*) filter(where z.lab_revision is not null) revised
 from public.acsa_neural_evaluations e cross join (values (7),(30)) d(days) left join public.acsa_neural_turns z on z.id=e.turn_id where e.created_at>=now()-make_interval(days=>d.days) group by 1,2 order by 1,2) j),
 'repeated',(select coalesce(jsonb_agg(j),'[]') from (select agent,dimension,count(*) n from public.acsa_neural_feedback where status<>'rejected' and created_at>=now()-interval '30 days' group by 1,2 having count(*)>1 order by 3 desc) j),
 'items',(select coalesce(jsonb_agg(j),'[]') from (select r.id,r.agent,r.title,r.question,r.author_id<>u eligible,x.judge=u mine,x.verdict,x.activated_at,x.withdrawn_at,(select count(*) from public.acsa_neural_turns z where z.lab_revision=r.id) uses from acsa_internal.lab_ready r left join acsa_internal.lab_trials x on x.proposal=r.id) j));
 end if;
 if op='withdraw' then
 update acsa_internal.lab_trials set withdrawn_at=now(),withdrawn_by=u where proposal=k and activated_at is not null and withdrawn_at is null;
 if not found then raise exception 'Inactive';end if;return '{}'::jsonb;end if;
 select * into strict r from acsa_internal.lab_ready where id=k and author_id<>u;
 if op='pair' then
 insert into acsa_internal.lab_trials(proposal,judge,candidate,baseline,source_digest) values(k,u,r.proposal,r.answer,r.sha256) on conflict do nothing;
 end if;
 select * into strict x from acsa_internal.lab_trials where proposal=k and candidate=r.proposal and baseline=r.answer and source_digest=r.sha256 for update;
 if op='pair' and x.verdict is null and x.judge=u then
 return jsonb_build_object('a',case when x.flip then r.proposal else r.answer end,'b',case when x.flip then r.answer else r.proposal end);
 elsif op='vote' and x.verdict is null and x.judge=u and payload->>'choice' in ('a','b','none') then
 update acsa_internal.lab_trials set verdict=(payload->>'choice'=case when x.flip then 'a' else 'b' end),judged_at=now() where proposal=k;
 elsif op='activate' and x.verdict and x.activated_at is null then
 update acsa_internal.lab_trials set activated_at=now(),activated_by=u where proposal=k;
 else raise exception 'Invalid transition';end if;
 return '{}'::jsonb;
end $$;
revoke all on function public.acsa_lab_v2(text,jsonb) from public,anon;
grant execute on function public.acsa_lab_v2(text,jsonb) to authenticated;
notify pgrst,'reload schema';