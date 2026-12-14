-- Neural Lab E1 foundation. Server-only; no learner access until authenticated API is reviewed.
create table public.acsa_neural_slots (
 slot smallint primary key check (slot between 1 and 20),
 profile text not null check(profile in ('medico','enfermero','tem_paramedico','instructor','estudiante_avanzado')),
 trainer_id uuid unique references auth.users(id) on delete restrict,
 accepted_at timestamptz,
 check ((trainer_id is null) = (accepted_at is null))
);
insert into public.acsa_neural_slots(slot,profile)
select n, case when n<=3 then 'medico' when n<=7 then 'enfermero' when n<=13 then 'tem_paramedico' when n<=17 then 'instructor' else 'estudiante_avanzado' end from generate_series(1,20) n;
create table public.acsa_neural_sources (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 500),
 author text not null, edition text, publication_year integer check(publication_year between 1800 and 2100),
 source_type text not null check(source_type in ('guideline','systematic_review','study','textbook','local_protocol','other')),
 source_url text, license_basis text not null check(length(trim(license_basis))>0),
 storage_path text unique, sha256 text unique check(sha256 is null or sha256 ~ '^[a-f0-9]{64}$'),
 review_status text not null default 'pending' check(review_status in ('pending','approved','rejected','superseded')),
 created_at timestamptz not null default now(), reviewed_at timestamptz, reviewer_id uuid references auth.users(id),
 review_note text,
 check(review_status='pending' or (reviewed_at is not null and reviewer_id is not null and length(trim(coalesce(review_note,'')))>0)),
 check(review_status<>'approved' or (sha256 is not null and storage_path is not null))
);
create table public.acsa_neural_feedback (
 id uuid primary key default gen_random_uuid(),
 trainer_slot smallint not null references public.acsa_neural_slots(slot),
 trainer_id uuid not null references auth.users(id),
 agent text not null check(agent in ('apollo','sophia','daniel')),
 agent_revision text not null, scenario_id text,
 dimension text not null check(dimension in ('clinical_accuracy','safety','reasoning','communication','consistency')),
 observation text not null check(length(trim(observation)) between 1 and 4000),
 suggested_change text check(length(suggested_change)<=4000),
 source_id uuid references public.acsa_neural_sources(id),
 status text not null default 'pending' check(status in ('pending','reviewing','accepted','rejected')),
 created_at timestamptz not null default now()
);
create table public.acsa_neural_evaluations (
 id uuid primary key default gen_random_uuid(),
 agent text not null check(agent in ('apollo','sophia','daniel')),
 agent_revision text not null, rubric_revision text not null, case_id text not null,
 evaluator_id uuid not null references auth.users(id),
 clinical_accuracy smallint not null check(clinical_accuracy between 0 and 100),
 safety smallint not null check(safety between 0 and 100),
 reasoning smallint not null check(reasoning between 0 and 100),
 communication smallint not null check(communication between 0 and 100),
 consistency smallint not null check(consistency between 0 and 100),
 critical_error boolean not null, rationale text not null check(length(trim(rationale))>0),
 weighted_score numeric(5,2) generated always as (clinical_accuracy*.30+safety*.25+reasoning*.20+communication*.15+consistency*.10) stored,
 created_at timestamptz not null default now(),
 unique(agent,agent_revision,rubric_revision,case_id,evaluator_id)
);
alter table public.acsa_neural_slots enable row level security;
alter table public.acsa_neural_sources enable row level security;
alter table public.acsa_neural_feedback enable row level security;
alter table public.acsa_neural_evaluations enable row level security;
revoke all on public.acsa_neural_slots,public.acsa_neural_sources,public.acsa_neural_feedback,public.acsa_neural_evaluations from public,anon,authenticated;
grant select,insert,update,delete on public.acsa_neural_slots,public.acsa_neural_sources,public.acsa_neural_feedback,public.acsa_neural_evaluations to service_role;
-- No production retrieval or clinical rules modified. Scores are rubric observations, not readiness claims.
