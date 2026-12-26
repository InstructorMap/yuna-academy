-- Isolated CI database only; minimal fixtures for dependencies already installed in YUNA.
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create schema acsa_internal;
grant usage on schema auth,acsa_internal to anon,authenticated,service_role;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table auth.users(id uuid primary key);
create table public.acsa_admins(user_id uuid);
create table public.acsa_staff_roles(user_id uuid,role text,active boolean);
create table public.acsa_instructor_assignments(user_id uuid,course_id text,active boolean);
create table public.acsa_enrollments(user_id uuid,course_id text,status text);
alter table public.acsa_enrollments enable row level security;
insert into auth.users values
('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000004'),('00000000-0000-0000-0000-000000000005');
insert into acsa_enrollments values ('00000000-0000-0000-0000-000000000001','paramedico','active'),('00000000-0000-0000-0000-000000000002','paramedico','active'),('00000000-0000-0000-0000-000000000004','paramedico','inactive');
insert into acsa_instructor_assignments values ('00000000-0000-0000-0000-000000000003','paramedico',true);
create table public.acsa_neural_sessions(id uuid primary key default gen_random_uuid(),owner_id uuid,scenario text default 'daniel-trauma-v1',revision text default 'neural-e3-v1');
grant select,insert,update on public.acsa_neural_sessions to service_role;
create function public.acsa_neural_start(p_user uuid) returns uuid language sql as $$ insert into public.acsa_neural_sessions(owner_id) values(p_user) returning id $$;
revoke all on function public.acsa_neural_start(uuid) from public;
grant execute on function public.acsa_neural_start(uuid) to service_role;
-- Model the already existing approved-candidate view and trials. These are fake source rows, not releases.
create table acsa_internal.lab_ready(id uuid,proposal text,answer text,sha256 text,scenario text,base_revision text,agent text,topic text,engine text,question text);
create table acsa_internal.lab_trials(proposal uuid,candidate text,baseline text,source_digest text,activated_at timestamptz,withdrawn_at timestamptz,verdict boolean);
insert into acsa_internal.lab_ready values('00000000-0000-0000-0000-000000000099','reviewed synthetic response','original','digest','respiratory-1','xr-d3-v1','daniel','symptoms','local','question');
insert into acsa_internal.lab_trials values('00000000-0000-0000-0000-000000000099','reviewed synthetic response','original','digest',now(),null,true);
