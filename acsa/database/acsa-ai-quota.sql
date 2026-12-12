-- Applied acsa_ai_pilot_quota in YUNA. Service-only counters, no conversation storage.
create table public.acsa_ai_usage(day date not null,bucket text not null,calls integer not null check(calls between 0 and 40),primary key(day,bucket));
alter table public.acsa_ai_usage enable row level security;
revoke all on public.acsa_ai_usage from public,anon,authenticated;
grant select,insert,update,delete on public.acsa_ai_usage to service_role;
-- Reservation RPC uses transaction advisory lock and per-user/global caps. See migration history acsa_ai_pilot_quota.