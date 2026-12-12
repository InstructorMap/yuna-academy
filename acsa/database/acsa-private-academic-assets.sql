-- Deployed via acsa_private_academic_assets_v1 and acsa_close_public_knowledge_v1.
create table public.acsa_private_assets (
 id text primary key check (id ~ '^[a-z0-9-]+$'), title text not null,
 mime text not null check(mime in ('application/pdf','application/json','text/html','text/javascript')),
 payload bytea not null, course_ids text[] not null default '{}', source_sha text not null,
 created_at timestamptz not null default now()
);
alter table public.acsa_private_assets enable row level security;
revoke all on public.acsa_private_assets from public,anon,authenticated;
grant select on public.acsa_private_assets to authenticated;
grant all on public.acsa_private_assets to service_role;
create policy acsa_private_assets_read on public.acsa_private_assets for select to authenticated using (
 not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
 and (exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))
 or exists(select 1 from public.acsa_enrollments e where e.user_id=(select auth.uid()) and e.status='active' and e.course_id=any(acsa_private_assets.course_ids))
 or exists(select 1 from public.acsa_instructor_assignments i where i.user_id=(select auth.uid()) and i.active and i.course_id=any(acsa_private_assets.course_ids)))
);
create function public.acsa_private_read(p_id text) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',id,'title',title,'mime',mime,'base64',encode(payload,'base64')) from public.acsa_private_assets where id=p_id
$$;
revoke all on function public.acsa_private_read(text) from public,anon,authenticated;
grant execute on function public.acsa_private_read(text) to authenticated;
drop policy acsa_public_catalog_read on public.acsa_library_resources;
revoke select on public.acsa_library_resources from anon;
create policy acsa_private_catalog_read on public.acsa_library_resources for select to authenticated using (
 not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
 and (exists(select 1 from public.acsa_admins where user_id=(select auth.uid()))
 or (published and exists(select 1 from public.acsa_private_assets a where a.id=acsa_library_resources.id)))
);
drop policy acsa_knowledge_published_study on public.acsa_knowledge_pages;
revoke select on public.acsa_knowledge_pages from anon;
create policy acsa_private_knowledge_read on public.acsa_knowledge_pages for select to authenticated using (
 review_status<>'withdrawn' and exists(select 1 from public.acsa_private_assets a where a.id=acsa_knowledge_pages.resource_id)
 and exists(select 1 from public.acsa_library_resources r where r.id=acsa_knowledge_pages.resource_id and r.published)
);
revoke execute on function public.acsa_knowledge_search(text,integer,boolean) from anon,public;
grant execute on function public.acsa_knowledge_search(text,integer,boolean) to authenticated,service_role;
-- Content deliberately not included in public SQL source.
