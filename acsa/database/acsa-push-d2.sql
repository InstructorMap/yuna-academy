-- ACSA-only notification devices, gated dispatch; no EMP device or data is used.
begin;
set local lock_timeout='5s';
create table acsa_internal.acsa_push_config(id boolean primary key default true check(id),enabled boolean not null default false);
insert into acsa_internal.acsa_push_config(id,enabled) values(true,false);
create table acsa_internal.acsa_push_devices(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 token text not null unique check(length(token) between 50 and 4096),created_at timestamptz not null default now(),last_seen timestamptz not null default now()
);
create index acsa_push_devices_user_idx on acsa_internal.acsa_push_devices(user_id);
create table acsa_internal.acsa_push_outbox(
 id uuid primary key default gen_random_uuid(),device_id uuid not null references acsa_internal.acsa_push_devices(id) on delete cascade,
 event_key text not null,created_at timestamptz not null default now(),state text not null default 'pending' check(state in ('pending','leased','sent','failed')),
 attempts integer not null default 0,lease_until timestamptz,sent_at timestamptz,unique(device_id,event_key)
);
create index acsa_push_outbox_delivery_idx on acsa_internal.acsa_push_outbox(state,created_at);
alter table acsa_internal.acsa_push_config enable row level security;
alter table acsa_internal.acsa_push_devices enable row level security;
alter table acsa_internal.acsa_push_outbox enable row level security;
revoke all on acsa_internal.acsa_push_config,acsa_internal.acsa_push_devices,acsa_internal.acsa_push_outbox from public,anon,authenticated,service_role;
create function public.acsa_push_status() returns boolean language plpgsql stable security definer set search_path='' as $$
begin perform acsa_internal.acsa_trajectory_actor(); return (select enabled from acsa_internal.acsa_push_config where id); end $$;
create function public.acsa_push_register(p_token text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();
begin
 if coalesce(length(p_token),0) not between 50 and 4096 then raise exception 'invalid_device_token';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token,422039));
 delete from acsa_internal.acsa_push_devices where token=p_token and user_id<>u;
 insert into acsa_internal.acsa_push_devices(user_id,token) values(u,p_token) on conflict(token) do update set last_seen=now();
 return true;
end $$;
create function public.acsa_push_unregister(p_token text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();
begin delete from acsa_internal.acsa_push_devices where token=p_token and user_id=u;return true;end $$;
revoke all on function public.acsa_push_status(),public.acsa_push_register(text),public.acsa_push_unregister(text) from public,anon;
grant execute on function public.acsa_push_status(),public.acsa_push_register(text),public.acsa_push_unregister(text) to authenticated;
create function public.acsa_push_claim() returns table(job_id uuid,token text) language plpgsql security definer set search_path='' as $$
declare today date:=(now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
 if not (select enabled from acsa_internal.acsa_push_config where id) then return; end if;
 -- A registered device receives only new events from its own campus account.
 with devices as (
  select d.* from acsa_internal.acsa_push_devices d join auth.users u on u.id=d.user_id
  where d.last_seen>now()-interval '90 days' and u.email_confirmed_at is not null
 ), events as (
  select d.id device_id,'notice:'||a.id event_key from devices d join public.acsa_announcements a on a.published and a.created_at>=greatest(d.created_at,now()-interval '24 hours')
   where a.course_id is null or exists(select 1 from public.acsa_enrollments e where e.user_id=d.user_id and e.course_id=a.course_id and e.status='active')
  union all select d.id,'task:'||t.id from devices d join public.acsa_enrollments e on e.user_id=d.user_id and e.status='active' join public.acsa_learning_tasks t on t.course_id=e.course_id and t.published and t.created_at>=greatest(d.created_at,now()-interval '24 hours')
  union all select d.id,'review:'||r.task_id||':'||extract(epoch from r.reviewed_at)::text from devices d join public.acsa_learning_reviews r on r.user_id=d.user_id and r.reviewed_at>=greatest(d.created_at,now()-interval '24 hours')
  union all select d.id,'cert:'||c.id||':'||extract(epoch from coalesce(c.revoked_at,c.issued_at))::text from devices d join public.acsa_certificates c on c.user_id=d.user_id and coalesce(c.revoked_at,c.issued_at)>=greatest(d.created_at,now()-interval '24 hours')
  union all select d.id,'calendar:'||a.id||':'||extract(epoch from a.starts_at)::text from devices d join public.acsa_enrollments e on e.user_id=d.user_id and e.status='active' join public.acsa_calendar a on a.course_id=e.course_id and a.published and a.starts_at between now() and now()+interval '24 hours'
  union all select d.id,'finance:'||s.charge_id||':'||s.financial_state||':'||s.grace_until from devices d join public.acsa_tariff_contracts c on c.user_id=d.user_id and c.mode='monthly' cross join lateral acsa_internal.acsa_monthly_schedule(c.id,today) s where s.charge_status<>'paid' and not s.payment_pending and s.financial_state in ('due_soon','grace','suspended') and s.due_date>=today-30
 ) insert into acsa_internal.acsa_push_outbox(device_id,event_key)
 select distinct e.device_id,e.event_key from events e where not exists(select 1 from devices d join public.acsa_notice_reads r on r.user_id=d.user_id and r.notice_id=e.event_key where d.id=e.device_id)
 on conflict(device_id,event_key) do nothing;
 -- A maximum of one generic alert per device per cycle. Expired jobs cannot leak old events.
 update acsa_internal.acsa_push_outbox set state='failed' where state in ('pending','leased') and (created_at<now()-interval '24 hours' or attempts>=3);
 return query with candidates as (
  select o.id from acsa_internal.acsa_push_outbox o join acsa_internal.acsa_push_devices d on d.id=o.device_id
   where (o.state='pending' or (o.state='leased' and o.lease_until<now())) and d.last_seen>now()-interval '90 days'
   and not exists(select 1 from acsa_internal.acsa_push_outbox x where x.device_id=o.device_id and x.state='leased' and x.lease_until>=now())
   and not exists(select 1 from acsa_internal.acsa_push_outbox x where x.device_id=o.device_id and x.state='sent' and x.sent_at>now()-interval '30 minutes')
   and not exists(select 1 from acsa_internal.acsa_push_outbox x where x.device_id=o.device_id and (x.state='pending' or (x.state='leased' and x.lease_until<now())) and (x.created_at,x.id)<(o.created_at,o.id))
   order by o.created_at limit 50 for update of o skip locked
 ), leased as (
  update acsa_internal.acsa_push_outbox o set state='leased',lease_until=now()+interval '5 minutes',attempts=o.attempts+1
  from candidates c where o.id=c.id returning o.id,o.device_id
 ) select l.id,d.token from leased l join acsa_internal.acsa_push_devices d on d.id=l.device_id;
end $$;
create function public.acsa_push_finish(p_job uuid,p_result text) returns boolean language plpgsql security definer set search_path='' as $$
declare d uuid;
begin
 if p_result not in ('sent','retry','invalid','failed') then raise exception 'invalid_result'; end if;
 select device_id into d from acsa_internal.acsa_push_outbox where id=p_job and state='leased' for update;
 if not found then return false; end if;
 if p_result='invalid' then delete from acsa_internal.acsa_push_devices where id=d;
 elsif p_result='sent' then
  update acsa_internal.acsa_push_outbox set state='sent',sent_at=now(),lease_until=null where device_id=d and state in ('pending','leased');
 else update acsa_internal.acsa_push_outbox set state=case when p_result='retry' and attempts<3 then 'pending' else 'failed' end,lease_until=null where id=p_job;
 end if;
 return true;
end $$;
revoke all on function public.acsa_push_claim(),public.acsa_push_finish(uuid,text) from public,anon,authenticated;
grant execute on function public.acsa_push_claim(),public.acsa_push_finish(uuid,text) to service_role;
commit;
