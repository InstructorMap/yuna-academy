-- Applied to YUNA, 2026-12-11. No transcript/audio.
create table public.acsa_case_reviews (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 case_id text not null check (case_id='daniel-trauma-v1'),
 duration_s integer not null check (duration_s between 0 and 600),
 action_count integer not null check (action_count between 0 and 200),
 reasoned_count integer not null check (reasoned_count between 0 and action_count),
 patient_turns integer not null check (patient_turns between 0 and 100),
 mentor_turns integer not null check (mentor_turns between 0 and 100 and patient_turns+mentor_turns<=100)
);
alter table public.acsa_case_reviews enable row level security;
revoke all on public.acsa_case_reviews from public, anon, authenticated;
grant select, delete on public.acsa_case_reviews to authenticated;
grant insert (case_id,duration_s,action_count,reasoned_count,patient_turns,mentor_turns) on public.acsa_case_reviews to authenticated;
create policy acsa_reviews_read_own on public.acsa_case_reviews for select to authenticated using ((select auth.uid())=user_id);
create policy acsa_reviews_insert_own on public.acsa_case_reviews for insert to authenticated with check ((select auth.uid())=user_id);
create policy acsa_reviews_delete_own on public.acsa_case_reviews for delete to authenticated using ((select auth.uid())=user_id);
create index acsa_reviews_user_created_idx on public.acsa_case_reviews(user_id,created_at desc);
