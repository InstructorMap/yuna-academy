begin;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); sid uuid; tid uuid; b uuid; f uuid; k uuid; j jsonb; a text; ag text;
begin
insert into auth.users(id) values(u),(v);
insert into public.acsa_admins(user_id) values(u),(v);
perform set_config('request.jwt.claim.sub',u::text,true);
perform public.acsa_lab_v2('stats');
insert into public.acsa_neural_sources(title,author,source_type,license_basis,storage_path,sha256,review_status,reviewed_at,reviewer_id,review_note) values('TEST','TEST','study','TEST','test/'||u,repeat('a',64),'approved',now(),u,'synthetic test') returning id into b;
insert into public.acsa_neural_pages(source_id,page_no,body) values(b,1,repeat('prueba educativa ',50));
insert into public.acsa_neural_sessions(owner_id,consent_version) values(u,'training-v1') returning id into sid;
foreach ag in array array['apollo','sophia','daniel'] loop
insert into public.acsa_neural_turns(session_id,agent,question,answer,topic,engine,case_second) values(sid,ag,'prueba','base','test','local',1) returning id into tid;
insert into public.acsa_neural_feedback(trainer_id,agent,agent_revision,dimension,observation,status,turn_id,origin) values(u,ag,'neural-e3-v1','communication','synthetic test','reviewing',tid,'director') returning id into f;
insert into public.acsa_neural_proposals(agent,feedback_id,kind,base_revision,proposal,test_plan,source_id,state,author_id,reviewer_id) values(ag,f,'communication','neural-e3-v1','test revised','synthetic test',b,'reviewed',v,u) returning id into k;
perform set_config('request.jwt.claim.sub',v::text,true);
begin perform public.acsa_lab_v2('pair',jsonb_build_object('id',k));raise exception 'author accepted';exception when no_data_found then null;end;
perform set_config('request.jwt.claim.sub',u::text,true);
j:=public.acsa_lab_v2('pair',jsonb_build_object('id',k));
perform public.acsa_lab_v2('vote',jsonb_build_object('id',k,'choice',case when j->>'a'='base' then 'b' else 'a' end));
perform public.acsa_lab_v2('activate',jsonb_build_object('id',k));
insert into public.acsa_neural_turns(session_id,agent,question,answer,topic,engine,case_second) values(sid,ag,'prueba','base','test','local',2) returning id into tid;
j:=public.acsa_lab_v2('turn',jsonb_build_object('id',tid));
if j->>'answer' is distinct from 'test revised' or j->>'reference' is null then raise exception 'failed %',j;end if;
perform public.acsa_lab_v2('stats');
insert into public.acsa_neural_turns(session_id,agent,question,answer,topic,engine,case_second) values(sid,case when ag='apollo' then 'sophia' else 'apollo' end,'prueba','base','test','local',2) returning answer into a;
if a<>'base' then raise exception 'cross-agent';end if;
insert into public.acsa_neural_turns(session_id,agent,question,answer,topic,engine,case_second) values(sid,ag,'otra','base','test','local',2) returning answer into a;
if a<>'base' then raise exception 'cross-question';end if;
perform public.acsa_lab_v2('withdraw',jsonb_build_object('id',k));
insert into public.acsa_neural_turns(session_id,agent,question,answer,topic,engine,case_second) values(sid,ag,'prueba','base','test','local',2) returning answer into a;
if a<>'base' then raise exception 'rollback';end if;
end loop;end $$;
rollback;