-- Applied migration acsa_learning_memory_evidence. Legacy rows retain unknown evidence.
alter table public.acsa_case_reviews add column if not exists explored boolean, add column if not exists monitor_read boolean, add column if not exists reassessed boolean;
grant select(explored,monitor_read,reassessed), insert(explored,monitor_read,reassessed) on public.acsa_case_reviews to authenticated;
create or replace function public.acsa_learning_patterns() returns table(area text,students bigint,exercises bigint,without_record bigint)
language sql stable security invoker set search_path='' as $$
select x.area,count(distinct r.user_id),count(*),count(*) filter(where x.recorded=false)
from public.acsa_case_reviews r cross join lateral(values ('exploracion',r.explored),('monitor',r.monitor_read),('reevaluacion',r.reassessed),('interrogatorio',r.patient_turns>0),('fundamento',r.reasoned_count>0)) x(area,recorded)
where x.recorded is not null and r.case_id='daniel-trauma-v1' group by x.area having count(distinct r.user_id)>=5
$$;
revoke all on function public.acsa_learning_patterns() from public,anon,authenticated;
grant execute on function public.acsa_learning_patterns() to service_role;