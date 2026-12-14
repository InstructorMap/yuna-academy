begin;
create function public.acsa_neural_recheck_open() returns trigger language plpgsql security invoker set search_path='' as $$
declare d jsonb;
begin
 if exists(select 1 from public.acsa_neural_settings where singleton and training_open) then
 d:=public.acsa_neural_evolution();
 if (d->>'approved_sources')::int<1 or exists(select 1 from jsonb_array_elements(d->'agents') a where a->>'score' is null or (a->>'critical')::boolean) then
 update public.acsa_neural_settings set training_open=false where singleton and training_open;
 end if;
 end if;
 return null;
end $$;
create trigger acsa_neural_recheck_evaluations after insert or update or delete on public.acsa_neural_evaluations for each statement execute function public.acsa_neural_recheck_open();
create trigger acsa_neural_recheck_sources after insert or update or delete on public.acsa_neural_sources for each statement execute function public.acsa_neural_recheck_open();
revoke all on function public.acsa_neural_recheck_open() from public,anon,authenticated;
grant execute on function public.acsa_neural_recheck_open() to service_role;
commit;