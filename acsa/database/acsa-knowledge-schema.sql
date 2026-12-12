-- Schema already applied in YUNA via acsa_knowledge_pages_v1. Reference only.
create table public.acsa_knowledge_pages (
 resource_id text not null references public.acsa_library_resources(id) on delete cascade,
 page_no integer not null check(page_no between 1 and 1000),
 source_revision text not null check(source_revision ~ '^[a-f0-9]{40}$'),
 body text not null check(length(body) between 40 and 18000),
 review_status text not null default 'pending' check(review_status in ('pending','approved','withdrawn')),
 reviewed_at timestamptz,
 search_vector tsvector generated always as (to_tsvector('spanish'::regconfig,body)) stored,
 primary key(resource_id,page_no), check(review_status <> 'approved' or reviewed_at is not null));
alter table public.acsa_knowledge_pages enable row level security;
revoke all on public.acsa_knowledge_pages from public,anon,authenticated;
grant select on public.acsa_knowledge_pages to anon,authenticated;
grant select,insert,update,delete on public.acsa_knowledge_pages to service_role;
create policy acsa_knowledge_published_study on public.acsa_knowledge_pages for select to anon,authenticated using(review_status <> 'withdrawn' and exists(select 1 from public.acsa_library_resources r where r.id=resource_id and r.published and r.resource->>'rights'='propio' and r.resource->>'hosting'='local'));
create index acsa_knowledge_fts_idx on public.acsa_knowledge_pages using gin(search_vector);
create or replace function public.acsa_knowledge_search(p_query text,p_limit integer default 5,p_approved_only boolean default false)
returns table(resource_id text,title text,url text,edition text,page_no integer,excerpt text,review_status text,source_revision text,score real)
language sql stable security invoker set search_path='' as $$
 with q as(select websearch_to_tsquery('spanish'::regconfig,left(coalesce(p_query,''),300)) as term),
 hits as(select k.resource_id,r.resource->>'title' as title,r.resource->>'url' as url,r.resource->>'edition' as edition,k.page_no,left(k.body,18000) as excerpt,k.review_status,k.source_revision,ts_rank(k.search_vector,q.term) as score from public.acsa_knowledge_pages k join public.acsa_library_resources r on r.id=k.resource_id cross join q where r.published and r.resource->>'rights'='propio' and r.resource->>'hosting'='local' and k.review_status<>'withdrawn' and (not coalesce(p_approved_only,false) or k.review_status='approved') and k.search_vector @@ q.term)
 select * from hits order by score desc,resource_id,page_no limit greatest(1,least(coalesce(p_limit,5),10)) $$;
revoke all on function public.acsa_knowledge_search(text,integer,boolean) from public,anon,authenticated;
grant execute on function public.acsa_knowledge_search(text,integer,boolean) to anon,authenticated,service_role;