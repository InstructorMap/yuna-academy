begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('acsa-neural-pdf','acsa-neural-pdf',false,50000000,array['application/pdf']);
create policy acsa_neural_pdf_insert on storage.objects for insert to authenticated with check(bucket_id='acsa-neural-pdf' and name ~ '^[a-f0-9]{64}[.]pdf$' and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and (exists(select 1 from public.acsa_admins where user_id=(select auth.uid())) or exists(select 1 from public.acsa_staff_roles where user_id=(select auth.uid()) and active and role='director')));
create policy acsa_neural_pdf_read on storage.objects for select to authenticated using(bucket_id='acsa-neural-pdf' and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and (exists(select 1 from public.acsa_admins where user_id=(select auth.uid())) or exists(select 1 from public.acsa_staff_roles where user_id=(select auth.uid()) and active and role='director')));
alter table public.acsa_neural_sources add column category text not null default 'other' check(category in ('prehospital','anatomy','pharmacology','resuscitation','communication','pedagogy','other')), add column expected_pages integer check(expected_pages between 1 and 5000), add column uploader_id uuid references auth.users(id), add column provider_allowed boolean not null default false;
create table public.acsa_neural_pages(
 source_id uuid not null references public.acsa_neural_sources(id) on delete restrict,
 page_no integer not null check(page_no between 1 and 5000),
 body text not null check(length(body)<=30000),
 search_vector tsvector generated always as (to_tsvector('spanish'::regconfig,body)) stored,
 primary key(source_id,page_no)
);
create index acsa_neural_pages_fts on public.acsa_neural_pages using gin(search_vector);
alter table public.acsa_neural_pages enable row level security;
revoke all on public.acsa_neural_pages from public,anon,authenticated;
grant select,insert,update on public.acsa_neural_pages to service_role;
create function public.acsa_neural_register(p_user uuid,p_title text,p_author text,p_edition text,p_year integer,p_type text,p_category text,p_license text,p_sha text,p_pages integer,p_provider boolean)
returns uuid language plpgsql security invoker set search_path='' as $$
declare s public.acsa_neural_sources%rowtype;
begin
 if p_sha !~ '^[a-f0-9]{64}$' or not exists(select 1 from storage.objects where bucket_id='acsa-neural-pdf' and name=p_sha||'.pdf') then raise exception 'Missing private PDF';end if;
 insert into public.acsa_neural_sources(title,author,edition,publication_year,source_type,category,license_basis,sha256,storage_path,expected_pages,uploader_id,provider_allowed)
 values(p_title,p_author,p_edition,p_year,p_type,p_category,p_license,p_sha,p_sha||'.pdf',p_pages,p_user,p_provider)
 on conflict(sha256) do nothing;
 select * into s from public.acsa_neural_sources where sha256=p_sha;
 if s.review_status<>'pending' or s.expected_pages<>p_pages then raise exception 'Existing source locked or incompatible';end if;
 return s.id;
end $$;
create function public.acsa_neural_ingest(p_source uuid,p_pages jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare s public.acsa_neural_sources%rowtype; n integer;
begin
 select * into s from public.acsa_neural_sources where id=p_source for update;
 if not found or s.review_status<>'pending' or s.expected_pages is null then raise exception 'Source locked';end if;
 if jsonb_typeof(p_pages)<>'array' or jsonb_array_length(p_pages) not between 1 and 12 then raise exception 'Invalid batch';end if;
 if exists(select 1 from jsonb_to_recordset(p_pages) as x(page_no integer,body text) where page_no is null or page_no not between 1 and s.expected_pages or body is null or length(body)>30000) then raise exception 'Invalid page';end if;
 insert into public.acsa_neural_pages(source_id,page_no,body) select p_source,x.page_no,x.body from jsonb_to_recordset(p_pages) as x(page_no integer,body text)
 on conflict(source_id,page_no) do update set body=excluded.body;
 select count(*) into n from public.acsa_neural_pages where source_id=p_source;return n;
end $$;
create function public.acsa_neural_source_review(p_source uuid,p_actor uuid,p_status text,p_note text) returns void language plpgsql security invoker set search_path='' as $$
declare s public.acsa_neural_sources%rowtype;
begin
 if not (exists(select 1 from public.acsa_admins where user_id=p_actor) or exists(select 1 from public.acsa_staff_roles where user_id=p_actor and active and role='director')) then raise exception 'Forbidden';end if;
 select * into s from public.acsa_neural_sources where id=p_source for update;
 if not found or p_status not in ('approved','rejected','superseded') or length(trim(coalesce(p_note,'')))<10 then raise exception 'Invalid review';end if;
 if p_status='approved' and (s.review_status<>'pending' or s.expected_pages is null or (select count(*) from public.acsa_neural_pages where source_id=p_source)<>s.expected_pages or not exists(select 1 from public.acsa_neural_pages where source_id=p_source and length(trim(body))>0) or not exists(select 1 from storage.objects where bucket_id='acsa-neural-pdf' and name=s.storage_path)) then raise exception 'Incomplete source';end if;
 if p_status in ('rejected','superseded') and s.review_status not in ('pending','approved') then raise exception 'Source already closed';end if;
 update public.acsa_neural_sources set review_status=p_status,reviewer_id=p_actor,reviewed_at=now(),review_note=p_note where id=p_source;
end $$;
create function public.acsa_neural_catalog() returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc),'[]'::jsonb) from (select a.id,a.title,a.author,a.edition,a.publication_year,a.source_type,a.category,a.license_basis,a.provider_allowed,a.review_status,a.review_note,a.storage_path,a.expected_pages,a.created_at,count(p.page_no) as indexed_pages,count(p.page_no) filter(where length(trim(p.body))=0) as blank_pages from public.acsa_neural_sources a left join public.acsa_neural_pages p on p.source_id=a.id group by a.id order by a.created_at desc limit 200) s;
$$;
create function public.acsa_neural_search(p_query text,p_limit integer default 5,p_provider_only boolean default true)
returns table(source_id uuid,title text,author text,edition text,page_no integer,excerpt text)
language sql stable security invoker set search_path='' as $$
 select s.id,s.title,s.author,s.edition,p.page_no,left(ts_headline('spanish'::regconfig,p.body,q.query,'StartSel=,StopSel=,MaxWords=80,MinWords=25,MaxFragments=2'),1200)
 from public.acsa_neural_pages p join public.acsa_neural_sources s on s.id=p.source_id cross join lateral (select websearch_to_tsquery('spanish'::regconfig,left(p_query,400)) query) q
 where s.review_status='approved' and (not p_provider_only or s.provider_allowed) and p.search_vector @@ q.query
 order by ts_rank(p.search_vector,q.query) desc,s.id,p.page_no limit greatest(1,least(coalesce(p_limit,5),10));
$$;
revoke all on function public.acsa_neural_register(uuid,text,text,text,integer,text,text,text,text,integer,boolean),public.acsa_neural_ingest(uuid,jsonb),public.acsa_neural_source_review(uuid,uuid,text,text),public.acsa_neural_catalog(),public.acsa_neural_search(text,integer,boolean) from public,anon,authenticated;
grant execute on function public.acsa_neural_register(uuid,text,text,text,integer,text,text,text,text,integer,boolean),public.acsa_neural_ingest(uuid,jsonb),public.acsa_neural_source_review(uuid,uuid,text,text),public.acsa_neural_catalog(),public.acsa_neural_search(text,integer,boolean) to service_role;
commit;