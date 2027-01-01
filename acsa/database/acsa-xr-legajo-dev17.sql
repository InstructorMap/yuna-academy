-- Standalone practice results only. Mutually exclusive with the full D3 team migration.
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
