-- REGISA: aranceles y recepción documental. No altera exámenes, pagos ni programas existentes.
do $$
declare n integer;
begin
  lock table public.regisa_profile_catalog, public.regisa_programs in share row exclusive mode;
  if (select count(*) from public.regisa_profile_catalog where kind='specialty') <> 128 then raise exception 'catalog_changed'; end if;
  with added as (
    insert into public.regisa_programs(target,title,core_target,price_cents,renewal_cents,question_count,passing_percent,duration_minutes,validity_months,enabled)
    select target,title,core_target,7500000,4000000,20,80,45,12,false
    from public.regisa_profile_catalog where kind='specialty'
    on conflict(target) do nothing returning target
  )
  update public.regisa_profile_catalog c set intake_open=true from added where c.target=added.target;
  get diagnostics n=row_count;
  if n not in (0,123) then raise exception 'unexpected_program_count %',n; end if;
end $$;
drop policy if exists regisa_open_profile_fees on public.regisa_programs;
create policy regisa_open_profile_fees on public.regisa_programs for select to anon,authenticated
using (exists(select 1 from public.regisa_profile_catalog c where c.kind='specialty' and c.target=regisa_programs.target and c.intake_open)
and exists(select 1 from public.regisa_release_controls where id=1 and commercial_open and intake_open));