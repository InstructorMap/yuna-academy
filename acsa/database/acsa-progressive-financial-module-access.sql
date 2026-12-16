-- Contract-based progressive academic access. No changes to prices or existing approved grants.
create or replace function acsa_internal.acsa_financial_unit_allowed(p_course text,p_unit integer)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c public.acsa_tariff_contracts%rowtype; r integer; n integer; required integer;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then return false; end if;
 if exists(select 1 from public.acsa_admins where user_id=uid) or exists(select 1 from public.acsa_staff_roles where user_id=uid and role='director' and active) or exists(select 1 from public.acsa_instructor_assignments where user_id=uid and course_id=p_course and active) then return true; end if;
 if not exists(select 1 from public.acsa_enrollments where user_id=uid and course_id=p_course and status in ('active','completed')) then return false; end if;
 select * into c from public.acsa_tariff_contracts where user_id=uid and course_id=p_course;
 if not found then return true; end if; -- grandfather authorized non-contract enrollment
 if c.mode='full' then return exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and concept='full' and status='paid'); end if;
 if c.mode<>'monthly' or c.installment_count<1 or not exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and concept='registration' and status='paid') then return false; end if;
 select count(*)::integer into n from public.acsa_course_units where course_id=p_course and not archived;
 if p_unit is null then required:=c.installment_count;
 else
 select pos into r from (select unit,row_number() over(order by coalesce(display_order,unit),unit)::integer pos from public.acsa_course_units where course_id=p_course and not archived) z where z.unit=p_unit;
 if r is null or n<1 then return false;end if;
 required:=case when n=1 then c.installment_count when n<c.installment_count then 1+((r-1)*(c.installment_count-1))/(n-1) else (r*c.installment_count+n-1)/n end;
 end if;
 return (select count(*) from public.acsa_tariff_charges where contract_id=c.id and concept='installment' and sequence between 1 and required and status='paid')=required;
end $$;
revoke all on function acsa_internal.acsa_financial_unit_allowed(text,integer) from public,anon;
grant execute on function acsa_internal.acsa_financial_unit_allowed(text,integer) to authenticated;
create policy acsa_unit_financial_gate on public.acsa_course_units as restrictive for select to authenticated using (acsa_internal.acsa_financial_unit_allowed(course_id,unit));
create policy acsa_material_financial_gate on public.acsa_course_materials as restrictive for select to authenticated using (acsa_internal.acsa_financial_unit_allowed(course_id,unit));
create policy acsa_progress_financial_insert on public.acsa_student_progress as restrictive for insert to authenticated with check (user_id=auth.uid() and acsa_internal.acsa_financial_unit_allowed(course_id,unit));
create policy acsa_progress_financial_update on public.acsa_student_progress as restrictive for update to authenticated using (user_id=auth.uid() and acsa_internal.acsa_financial_unit_allowed(course_id,unit)) with check (user_id=auth.uid() and acsa_internal.acsa_financial_unit_allowed(course_id,unit));
create policy acsa_task_financial_gate on public.acsa_learning_tasks as restrictive for select to authenticated using (acsa_internal.acsa_financial_unit_allowed(course_id,unit));
create policy acsa_submission_financial_gate on public.acsa_learning_submissions as restrictive for insert to authenticated with check (user_id=auth.uid() and exists(select 1 from public.acsa_learning_tasks t where t.id=task_id and acsa_internal.acsa_financial_unit_allowed(t.course_id,t.unit)));
create policy acsa_pdf_financial_gate on storage.objects as restrictive for select to authenticated using (bucket_id<>'acsa-private-pdf' or exists(select 1 from public.acsa_admins where user_id=auth.uid()) or exists(select 1 from public.acsa_staff_roles where user_id=auth.uid() and role='director' and active) or exists(select 1 from public.acsa_instructor_assignments where user_id=auth.uid() and active and course_id=split_part(name,'/',1)) or exists(select 1 from public.acsa_course_materials m where m.file_path=name and m.published and acsa_internal.acsa_financial_unit_allowed(m.course_id,m.unit)));
create or replace function acsa_internal.acsa_require_academic_payments()
returns trigger language plpgsql security definer set search_path='' as $$
declare c public.acsa_tariff_contracts%rowtype; paid integer;
begin
 if TG_TABLE_NAME='acsa_enrollments' then
  if new.status<>'completed' then return new; end if;
  if TG_OP='UPDATE' then if old.status='completed' then return new;end if;end if;
 end if;
 select * into c from public.acsa_tariff_contracts where user_id=new.user_id and course_id=new.course_id;
 if not found then return new; end if;
 if c.mode='full' then
  if not exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and concept='full' and status='paid') then raise exception 'academic_payments_pending'; end if;
 else
  select count(*) into paid from public.acsa_tariff_charges where contract_id=c.id and concept='installment' and sequence between 1 and c.installment_count and status='paid';
  if paid<>c.installment_count or not exists(select 1 from public.acsa_tariff_charges where contract_id=c.id and concept='registration' and status='paid') then raise exception 'academic_payments_pending'; end if;
 end if;
 return new;
end $$;
revoke all on function acsa_internal.acsa_require_academic_payments() from public,anon,authenticated;
create trigger acsa_require_paid_before_completion before insert or update of status on public.acsa_enrollments for each row execute function acsa_internal.acsa_require_academic_payments();
create trigger acsa_require_paid_before_certificate before insert on public.acsa_certificates for each row execute function acsa_internal.acsa_require_academic_payments();
