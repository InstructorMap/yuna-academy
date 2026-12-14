-- GDA: isolated private assets and document registry. No issuance or payment is enabled here.
begin;
create table public.acsa_gda_packages (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 course_id text not null,
 code uuid not null unique default gen_random_uuid(),
 status text not null default 'draft' check (status in ('draft','issued','revoked')),
 certificate_id uuid unique references public.acsa_certificates(id),
 payment_reference text,
 course_title text,
 hours integer check (hours is null or hours>0),
 issued_at timestamptz,
 revoked_at timestamptz,
 created_at timestamptz not null default now(),
 unique(user_id,course_id),
 foreign key(user_id,course_id) references public.acsa_enrollments(user_id,course_id),
 check(status='draft' or (certificate_id is not null and nullif(btrim(payment_reference),'') is not null and nullif(btrim(course_title),'') is not null and hours is not null and issued_at is not null)),
 check((status='revoked')=(revoked_at is not null))
);
alter table public.acsa_gda_packages enable row level security;
revoke all on public.acsa_gda_packages from public,anon,authenticated;
grant select(id,user_id,course_id,code,status,course_title,hours,issued_at,revoked_at,created_at) on public.acsa_gda_packages to authenticated;
grant all on public.acsa_gda_packages to service_role;
create policy acsa_gda_packages_read on public.acsa_gda_packages for select to authenticated using (
 (select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and (user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))
);
-- Public exact-token verification only; never returns holder identity, payment reference or personal data.
-- The privileged function is deliberately narrow because anonymous verification must not grant table access.
create function public.acsa_gda_verify(p_code uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('status',case when g.status='revoked' or c.revoked_at is not null then 'revoked' else 'issued' end,
 'course_title',g.course_title,'hours',g.hours,'issued_at',g.issued_at)
 from public.acsa_gda_packages g join public.acsa_certificates c on c.id=g.certificate_id and c.user_id=g.user_id and c.course_id=g.course_id
 where g.code=p_code and g.status in ('issued','revoked')),jsonb_build_object('status','not_found'));
$$;
revoke all on function public.acsa_gda_verify(uuid) from public,anon,authenticated;
grant execute on function public.acsa_gda_verify(uuid) to anon,authenticated,service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('acsa-gda-photos','acsa-gda-photos',false,1048576,array['image/jpeg']),
 ('acsa-gda-signatures','acsa-gda-signatures',false,1048576,array['image/png']),
 ('acsa-gda-documents','acsa-gda-documents',false,20971520,array['application/pdf','image/png']);
-- Student photos use exactly <user UUID>/photo.jpg. Administrators may inspect or replace existing student photos.
create policy acsa_gda_photo_read on storage.objects for select to authenticated using (
 bucket_id='acsa-gda-photos' and (select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and name ~ '^[0-9a-f-]{36}/photo\.jpg$' and
 ((storage.foldername(name))[1]=(select auth.uid())::text or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))
);
create policy acsa_gda_photo_insert on storage.objects for insert to authenticated with check (
 bucket_id='acsa-gda-photos' and (select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and exists(select 1 from public.acsa_students s where name=s.user_id::text||'/photo.jpg' and (s.user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))))
);
create policy acsa_gda_photo_update on storage.objects for update to authenticated using (
 bucket_id='acsa-gda-photos' and (select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and exists(select 1 from public.acsa_students s where name=s.user_id::text||'/photo.jpg' and (s.user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))))
) with check (
 bucket_id='acsa-gda-photos' and (select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and exists(select 1 from public.acsa_students s where name=s.user_id::text||'/photo.jpg' and (s.user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))))
);
-- Signature files are private; only superadministration can configure them. Never used by sample templates.
create policy acsa_gda_signatures_read on storage.objects for select to authenticated using (
 bucket_id='acsa-gda-signatures' and name in ('academic.png','general.png') and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))
);
create policy acsa_gda_signatures_insert on storage.objects for insert to authenticated with check (
 bucket_id='acsa-gda-signatures' and name in ('academic.png','general.png') and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))
);
create policy acsa_gda_signatures_update on storage.objects for update to authenticated using (
 bucket_id='acsa-gda-signatures' and name in ('academic.png','general.png') and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))
) with check (
 bucket_id='acsa-gda-signatures' and name in ('academic.png','general.png') and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))
);
-- Document writes remain service-only. Revocation of either underlying certificate or GDA blocks download.
create policy acsa_gda_documents_read on storage.objects for select to authenticated using (
 bucket_id='acsa-gda-documents' and (select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and exists(select 1 from public.acsa_gda_packages g join public.acsa_certificates c on c.id=g.certificate_id and c.user_id=g.user_id and c.course_id=g.course_id
 where (g.user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) and g.status='issued' and c.revoked_at is null and name in
 (g.id::text||'/diploma.pdf',g.id::text||'/analitico.pdf',g.id::text||'/credencial.pdf',g.id::text||'/credencial-frente.png',g.id::text||'/credencial-dorso.png',g.id::text||'/gda.pdf'))
);
commit;