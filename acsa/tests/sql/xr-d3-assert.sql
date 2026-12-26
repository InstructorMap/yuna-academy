\set ON_ERROR_STOP on
-- This SQL is never sent to the production database.
set role service_role;
select public.acsa_neural_start_xr('00000000-0000-0000-0000-000000000003','respiratory-1') as neural_id \gset
reset role;
select 1/(case when scenario='respiratory-1' and revision='xr-d3-v1' then 1 else 0 end) from acsa_neural_sessions where id=:'neural_id';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select 1/(case when public.acsa_xr_library_reviewed_reply('respiratory-1','daniel','symptoms',encode(sha256(convert_to('question','UTF8')),'hex'),encode(sha256(convert_to('original','UTF8')),'hex'))='reviewed synthetic response' then 1 else 0 end);
select 1/(case when public.acsa_xr_library_reviewed_reply('respiratory-2','daniel','symptoms',encode(sha256(convert_to('question','UTF8')),'hex'),encode(sha256(convert_to('original','UTF8')),'hex')) is null then 1 else 0 end);
select public.acsa_xr_team('create',null,'{"case":"respiratory-1","phase":"running","second":5,"vitals":{"hr":100,"sbp":120,"dbp":75,"spo2":94,"rr":25,"etco2":35,"temp":36.5},"primary":["assess_a"],"last":"assess_a","scene":true,"bleeding":false,"private":"NEVER_STORE"}'::jsonb)->>'room' as room \gset
select set_config('test.room',:'room',false);
select 1/(case when not (public.acsa_xr_team('read',:'room')->'frame'?'private') then 1 else 0 end);
select public.acsa_xr_save_practice('00000000-0000-0000-0000-000000000088','respiratory-1','{"duration_s":60,"primary_count":3,"sample_count":2,"opqrst_count":1,"secondary":false,"reevaluated":true,"handover":false,"scene_checked":true,"action_count":4,"reasoned_count":1}');
select public.acsa_xr_save_practice('00000000-0000-0000-0000-000000000088','respiratory-1','{"duration_s":60,"primary_count":3,"sample_count":2,"opqrst_count":1,"secondary":false,"reevaluated":true,"handover":false,"scene_checked":true,"action_count":4,"reasoned_count":1}');
select 1/(case when count(*)=1 then 1 else 0 end) from public.acsa_xr_practice_results;
-- Another learner cannot read before explicit join, cannot publish or send instructor notice.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin
 begin perform public.acsa_xr_team('read',current_setting('test.room')::uuid); raise exception 'read unexpectedly succeeded' using errcode='P0002'; exception when sqlstate 'P0001' then null;end;
end $$;
select public.acsa_xr_team('join',:'room');
do $$ begin
 begin perform public.acsa_xr_team('notice',current_setting('test.room')::uuid,null,'pause'); raise exception 'notice unexpectedly succeeded' using errcode='P0002'; exception when sqlstate 'P0001' then null;end;
 begin perform public.acsa_xr_team('publish',current_setting('test.room')::uuid,'{}'); raise exception 'publish unexpectedly succeeded' using errcode='P0002'; exception when sqlstate 'P0001' then null;end;
end $$;
select 1/(case when count(*)=0 then 1 else 0 end) from public.acsa_xr_practice_results;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.acsa_xr_team('join',:'room');
select 1/(case when public.acsa_xr_team('notice',:'room',null,'compare')->>'notice'='compare' then 1 else 0 end);
select 1/(case when count(*)=1 then 1 else 0 end) from public.acsa_xr_practice_results;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$ begin begin perform public.acsa_xr_team('join',current_setting('test.room')::uuid); raise exception 'inactive access' using errcode='P0002'; exception when sqlstate 'P0001' then null;end;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select 1/(case when public.acsa_xr_team('read',:'room')->>'notice'='compare' then 1 else 0 end);
select public.acsa_xr_team('close',:'room');
do $$ begin begin perform public.acsa_xr_team('read',current_setting('test.room')::uuid);raise exception 'closed room readable' using errcode='P0002';exception when sqlstate 'P0001' then null;end;end $$;
reset role;
update acsa_internal.lab_trials set withdrawn_at=now();
set role authenticated;
select 1/(case when public.acsa_xr_library_reviewed_reply('respiratory-1','daniel','symptoms',encode(sha256(convert_to('question','UTF8')),'hex'),encode(sha256(convert_to('original','UTF8')),'hex')) is null then 1 else 0 end);
reset role;
