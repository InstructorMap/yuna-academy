begin;
set local lock_timeout='5s';
create table public.acsa_notice_reads (
 user_id uuid not null references auth.users(id) on delete cascade,
 notice_id text not null check(length(notice_id) between 1 and 220),
 read_at timestamptz not null default now(),
 primary key(user_id,notice_id)
);
alter table public.acsa_notice_reads enable row level security;
revoke all on public.acsa_notice_reads from public,anon,authenticated;
grant select,insert on public.acsa_notice_reads to authenticated;
create policy acsa_notice_reads_self_select on public.acsa_notice_reads for select to authenticated using (user_id=auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false));
create policy acsa_notice_reads_self_insert on public.acsa_notice_reads for insert to authenticated with check(user_id=auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false));
commit;
