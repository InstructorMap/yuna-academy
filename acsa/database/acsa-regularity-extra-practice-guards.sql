create or replace function acsa_internal.acsa_course_not_overdue(p_course text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and (
 exists(select 1 from public.acsa_admins where user_id=auth.uid()) or exists(select 1 from public.acsa_staff_roles where user_id=auth.uid() and role='director' and active) or exists(select 1 from public.acsa_instructor_assignments where user_id=auth.uid() and course_id=p_course and active) or not exists(select 1 from public.acsa_tariff_contracts c where c.user_id=auth.uid() and c.course_id=p_course and acsa_internal.acsa_contract_overdue(c.id)))
$$;
revoke all on function acsa_internal.acsa_course_not_overdue(text) from public,anon;
grant execute on function acsa_internal.acsa_course_not_overdue(text) to authenticated;
create policy acsa_xr_regularity_gate on public.acsa_xr_scenarios as restrictive for select to authenticated using (acsa_internal.acsa_course_not_overdue('paramedico'));
create policy acsa_attempt_regularity_gate on public.acsa_practice_attempts as restrictive for insert to authenticated with check (user_id=auth.uid() and acsa_internal.acsa_course_not_overdue(course_id));
