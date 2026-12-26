-- Additive supervised co-observation and library evidence. No transcripts, names,
-- audio, locations or clinical records. All learner reports are self-declared.
begin;
create function acsa_internal.xr_d3_member(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select p_user is not null and (
 exists(select 1 from public.acsa_admins where user_id=p_user) or
 exists(select 1 from public.acsa_staff_roles where user_id=p_user and role='director' and active) or
 exists(select 1 from public.acsa_instructor_assignments where user_id=p_user and course_id='paramedico' and active) or
 exists(select 1 from public.acsa_enrollments where user_id=p_user and course_id='paramedico' and status='active'))
$$;
revoke all on function acsa_internal.xr_d3_member(uuid) from public,anon,authenticated;
create function acsa_internal.xr_d3_teacher() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
 exists(select 1 from public.acsa_admins where user_id=auth.uid()) or
 exists(select 1 from public.acsa_staff_roles where user_id=auth.uid() and role='director' and active) or
 exists(select 1 from public.acsa_instructor_assignments where user_id=auth.uid() and course_id='paramedico' and active))
$$;
revoke all on function acsa_internal.xr_d3_teacher() from public,anon;
grant execute on function acsa_internal.xr_d3_teacher() to authenticated;
create table acsa_internal.xr_d3_rooms(
 id uuid primary key default gen_random_uuid(), host uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '60 minutes',
 updated_at timestamptz not null default now(), closed boolean not null default false,
 frame jsonb not null default '{}'::jsonb, notice text, notice_seq bigint not null default 0,
 notice_at timestamptz
);
create table acsa_internal.xr_d3_members(
 room_id uuid not null references acsa_internal.xr_d3_rooms(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 primary key(room_id,user_id)
);
alter table acsa_internal.xr_d3_rooms enable row level security;
alter table acsa_internal.xr_d3_members enable row level security;
revoke all on acsa_internal.xr_d3_rooms,acsa_internal.xr_d3_members from public,anon,authenticated;

-- Shared frames are reconstructed, not stored directly from the client.
create function acsa_internal.xr_d3_frame(f jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare v jsonb; k text; n numeric; out jsonb:='{}'; areas text[]; a text;
begin
 if jsonb_typeof(f) is distinct from 'object' or length(f::text)>5000 or
 coalesce(f->>'phase','') not in ('ready','running','paused','finished') or
 coalesce(f->>'case','') !~ '^(daniel-trauma-v1|docente|(hemorrhage|airway|respiratory|cardiac|neuro|shock|metabolic|toxic|thermal|trauma)-[1-5])$' or
 jsonb_typeof(f->'second') is distinct from 'number' or (f->>'second')::numeric not between 0 and 600 or
 jsonb_typeof(f->'vitals') is distinct from 'object' or jsonb_typeof(f->'primary') is distinct from 'array'
 then raise exception 'Invalid frame';end if;
 v:=f->'vitals';
 foreach k in array array['hr','sbp','dbp','spo2','rr','etco2','temp'] loop
  if jsonb_typeof(v->k) is distinct from 'number' then raise exception 'Invalid vital';end if;
  n:=(v->>k)::numeric;
  if n<0 or n>300 or (k='spo2' and n>100) or (k='temp' and n>50) then raise exception 'Invalid vital';end if;
  out:=out||jsonb_build_object(k,n);
 end loop;
 select coalesce(array_agg(distinct z),'{}') into areas from jsonb_array_elements_text(f->'primary') z where z=any(array['assess_x','assess_a','assess_b','assess_c','assess_d','assess_e']);
 if jsonb_array_length(f->'primary')>6 or cardinality(areas)<>jsonb_array_length(f->'primary') then raise exception 'Invalid primary';end if;
 a:=f->>'last';
 if a is not null and a<>all(array['evaluar','cabeza','torax','extremidad','monitor','equipo','recursos','control','reevaluar','monitor_on','monitor_off','oxygen_on','oxygen_off','defib_on','defib_off','bag_open','bag_close','assess_x','assess_a','assess_b','assess_c','assess_d','assess_e','secondary','handover','pulse_check','pressure_check','ventilate','ventilate_off','splint_apply']) then raise exception 'Invalid action';end if;
 return jsonb_build_object('case',f->>'case','phase',f->>'phase','second',floor((f->>'second')::numeric),'vitals',out,'primary',areas,'last',a,'scene',coalesce(f->'scene'='true'::jsonb,false),'bleeding',coalesce(f->'bleeding'='true'::jsonb,false),'aed',coalesce(f->'aed'='true'::jsonb,false));
end $$;
revoke all on function acsa_internal.xr_d3_frame(jsonb) from public,anon,authenticated;

create function public.acsa_xr_team(p_op text,p_room uuid default null,p_frame jsonb default null,p_notice text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r acsa_internal.xr_d3_rooms%rowtype; id uuid; n integer;
begin
 if not acsa_internal.xr_d3_member(u) then raise exception 'Access denied';end if;
 if p_op='create' then
  perform pg_advisory_xact_lock(hashtextextended(u::text,3));
  delete from acsa_internal.xr_d3_rooms q where q.host=u;
  insert into acsa_internal.xr_d3_rooms(host,frame) values(u,acsa_internal.xr_d3_frame(p_frame)) returning xr_d3_rooms.id into id;
  return jsonb_build_object('room',id);
 end if;
 select q.* into r from acsa_internal.xr_d3_rooms q where q.id=p_room and q.expires_at>now() and not q.closed for update;
 if not found or not acsa_internal.xr_d3_member(r.host) then raise exception 'Room unavailable';end if;
 if p_op='join' and u<>r.host then
  if not exists(select 1 from acsa_internal.xr_d3_members m where m.room_id=r.id and m.user_id=u) then
   select count(*) into n from acsa_internal.xr_d3_members m where m.room_id=r.id;
   if n>=4 then raise exception 'Room full';end if;
   insert into acsa_internal.xr_d3_members(room_id,user_id) values(r.id,u);
  end if;
 elsif u<>r.host and not exists(select 1 from acsa_internal.xr_d3_members m where m.room_id=r.id and m.user_id=u) then raise exception 'Room unavailable';
 end if;
 if p_op='publish' and u=r.host then
  if r.updated_at>now()-interval '1 second' then return jsonb_build_object('throttled',true);end if;
  update acsa_internal.xr_d3_rooms q set frame=acsa_internal.xr_d3_frame(p_frame),updated_at=now() where q.id=r.id returning q.* into r;
 elsif p_op='notice' and u<>r.host and acsa_internal.xr_d3_teacher() and p_notice in ('justify','compare','pause','handover') then
  if r.notice_at is not null and r.notice_at>now()-interval '8 seconds' then raise exception 'Wait before another notice';end if;
  update acsa_internal.xr_d3_rooms q set notice=p_notice,notice_seq=q.notice_seq+1,notice_at=now() where q.id=r.id returning q.* into r;
 elsif p_op='leave' and u<>r.host then
  delete from acsa_internal.xr_d3_members m where m.room_id=r.id and m.user_id=u;
  return jsonb_build_object('left',true);
 elsif p_op='close' and u=r.host then
  delete from acsa_internal.xr_d3_rooms q where q.id=r.id;
  return jsonb_build_object('closed',true);
 elsif p_op not in ('join','read') then raise exception 'Access denied';
 end if;
 select count(*) into n from acsa_internal.xr_d3_members m where m.room_id=r.id and acsa_internal.xr_d3_member(m.user_id);
 return jsonb_build_object('room',r.id,'host',u=r.host,'teacher',acsa_internal.xr_d3_teacher(),'observers',n,'frame',r.frame,'updated_at',r.updated_at,'expires_at',r.expires_at,'notice',r.notice,'notice_seq',r.notice_seq);
end $$;
revoke all on function public.acsa_xr_team(text,uuid,jsonb,text) from public,anon;
grant execute on function public.acsa_xr_team(text,uuid,jsonb,text) to authenticated;

create table public.acsa_xr_practice_results(
 session_id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 case_id text not null check(case_id ~ '^(hemorrhage|airway|respiratory|cardiac|neuro|shock|metabolic|toxic|thermal|trauma)-[1-5]$'),
 revision text not null default 'xr-d3-v1' check(revision='xr-d3-v1'),
 created_at timestamptz not null default now(),
 duration_s integer not null check(duration_s between 0 and 600), primary_count integer not null check(primary_count between 0 and 6),
 sample_count integer not null check(sample_count between 0 and 6), opqrst_count integer not null check(opqrst_count between 0 and 6),
 secondary boolean not null, reevaluated boolean not null, handover boolean not null,
 scene_checked boolean not null, action_count integer not null check(action_count between 0 and 200),
 reasoned_count integer not null check(reasoned_count between 0 and action_count)
);
alter table public.acsa_xr_practice_results enable row level security;
revoke all on public.acsa_xr_practice_results from public,anon,authenticated;
grant select on public.acsa_xr_practice_results to authenticated;
create function acsa_internal.xr_d3_can_read_practice(p_student uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (p_student=auth.uid() or (
 acsa_internal.xr_d3_teacher() and exists(select 1 from public.acsa_enrollments e where e.user_id=p_student and e.course_id='paramedico' and e.status='active')));
$$;
revoke all on function acsa_internal.xr_d3_can_read_practice(uuid) from public,anon;
grant execute on function acsa_internal.xr_d3_can_read_practice(uuid) to authenticated;
create policy xr_d3_read_own_or_teacher on public.acsa_xr_practice_results for select to authenticated using (acsa_internal.xr_d3_can_read_practice(user_id));
create function public.acsa_xr_save_practice(p_session uuid,p_case text,p_evidence jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); id uuid;
begin
 if not acsa_internal.xr_d3_member(u) or p_session is null or p_evidence is null or length(p_evidence::text)>2000 then raise exception 'Access denied';end if;
 insert into public.acsa_xr_practice_results(session_id,user_id,case_id,duration_s,primary_count,sample_count,opqrst_count,secondary,reevaluated,handover,scene_checked,action_count,reasoned_count)
 values(p_session,u,p_case,(p_evidence->>'duration_s')::int,(p_evidence->>'primary_count')::int,(p_evidence->>'sample_count')::int,(p_evidence->>'opqrst_count')::int,
 (p_evidence->>'secondary')::boolean,(p_evidence->>'reevaluated')::boolean,(p_evidence->>'handover')::boolean,(p_evidence->>'scene_checked')::boolean,(p_evidence->>'action_count')::int,(p_evidence->>'reasoned_count')::int)
 on conflict(session_id) do nothing;
 select q.session_id into id from public.acsa_xr_practice_results q where q.session_id=p_session and q.user_id=u and q.case_id=p_case;
 if id is null then raise exception 'Invalid session';end if;
 return id;
end $$;
revoke all on function public.acsa_xr_save_practice(uuid,text,jsonb) from public,anon;
grant execute on function public.acsa_xr_save_practice(uuid,text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
