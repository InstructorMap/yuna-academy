create table public.acsa_tutor_goals(
 user_id uuid not null references public.acsa_students(user_id) on delete cascade,
 course_id text not null, unit integer not null,
 confidence text not null check(confidence in ('reforzar','practicar','comprendido')),
 updated_at timestamptz not null default now(),
 primary key(user_id,course_id,unit),
 foreign key(course_id,unit) references public.acsa_course_units(course_id,unit) on delete cascade,
 foreign key(user_id,course_id) references public.acsa_enrollments(user_id,course_id) on delete cascade
);
alter table public.acsa_tutor_goals enable row level security;
revoke all on public.acsa_tutor_goals from public,anon,authenticated;
grant select on public.acsa_tutor_goals to authenticated;
grant insert(user_id,course_id,unit,confidence),update(confidence,updated_at) on public.acsa_tutor_goals to authenticated;
grant all on public.acsa_tutor_goals to service_role;
create policy acsa_tutor_goal_read on public.acsa_tutor_goals for select to authenticated using(user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy acsa_tutor_goal_insert on public.acsa_tutor_goals for insert to authenticated with check(user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_enrollments e where e.user_id=acsa_tutor_goals.user_id and e.course_id=acsa_tutor_goals.course_id and e.status='active'));
create policy acsa_tutor_goal_update on public.acsa_tutor_goals for update to authenticated using(user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)) with check(user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_enrollments e where e.user_id=acsa_tutor_goals.user_id and e.course_id=acsa_tutor_goals.course_id and e.status='active'));
comment on table public.acsa_tutor_goals is 'Autoevaluación de confianza por alumno. No almacena diálogo, datos clínicos ni calificaciones oficiales.';