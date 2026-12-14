begin;
alter table public.acsa_learning_tasks add column unit integer;
alter table public.acsa_learning_tasks add constraint acsa_learning_tasks_unit_fk foreign key(course_id,unit) references public.acsa_course_units(course_id,unit);
grant select(unit),insert(unit),update(unit) on public.acsa_learning_tasks to authenticated;
create index acsa_learning_tasks_course_unit_idx on public.acsa_learning_tasks(course_id,unit);
-- Prevent changing the attribution of an already graded activity. Historical grades remain intact.
create function public.acsa_learning_task_unit_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' and old.unit is not null and new.unit is distinct from old.unit and exists(select 1 from public.acsa_learning_reviews r where r.task_id=old.id) then raise exception 'graded_unit_locked';end if;
 if new.unit is not null and not exists(select 1 from public.acsa_course_units u where u.course_id=new.course_id and u.unit=new.unit and not u.archived) then raise exception 'active_unit_required';end if;
 return new;
end $$;
revoke all on function public.acsa_learning_task_unit_guard() from public,anon,authenticated;
create trigger acsa_learning_task_unit_guard before insert or update of unit on public.acsa_learning_tasks for each row execute function public.acsa_learning_task_unit_guard();
commit;