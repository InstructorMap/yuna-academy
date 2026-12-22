create table acsa_internal.xr_health(day date, event text, samples bigint not null, total_ms bigint not null, slow bigint not null, primary key(day,event));
alter table acsa_internal.xr_health enable row level security;
revoke all on acsa_internal.xr_health from public,anon,authenticated;
create function public.acsa_xr_health(kind text, elapsed integer default 0) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
if auth.uid() is null then raise exception 'Sign in';end if;
if kind='report' then
 if not exists(select from public.acsa_admins where user_id=auth.uid()) then raise exception 'Restricted';end if;
 return (select coalesce(jsonb_agg(x),'[]') from (select event,sum(samples) n,round(sum(total_ms)/sum(samples)) ms,sum(slow) slow from acsa_internal.xr_health where day between d-6 and d group by event order by event) x);
end if;
if kind is null or kind not in ('interface','scene','patient','fallback','lost','restored','failed','voice','runtime','timeout','asset_failure') or elapsed is null or elapsed not between 0 and 120000 then raise exception 'Invalid metric';end if;
insert into acsa_internal.xr_health as h values(d,kind,1,elapsed,case when (kind='interface' and elapsed>=3000) or (kind='scene' and elapsed>8000) then 1 else 0 end)
on conflict(day,event) do update set samples=h.samples+1,total_ms=h.total_ms+excluded.total_ms,slow=h.slow+excluded.slow;
return '{}'::jsonb;end $$;
revoke all on function public.acsa_xr_health(text,integer) from public,anon;
grant execute on function public.acsa_xr_health(text,integer) to authenticated;
notify pgrst,'reload schema';