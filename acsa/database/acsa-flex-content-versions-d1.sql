-- D1: immutable private version for the already approved flexible curriculum.
-- No checkout flag, tariff, contract, paid charge or original asset is changed.
begin;
create table acsa_internal.acsa_flex_bundle_versions (
 source_sha text primary key,
 payload bytea not null,
 captured_at timestamptz not null default now()
);
create table acsa_internal.acsa_flex_pdf_versions (
 source_sha text not null references acsa_internal.acsa_flex_bundle_versions(source_sha),
 asset_id text not null, title text not null, payload bytea not null,
 asset_sha text not null, primary key(source_sha,asset_id)
);
alter table acsa_internal.acsa_flex_bundle_versions enable row level security;
alter table acsa_internal.acsa_flex_pdf_versions enable row level security;
revoke all on acsa_internal.acsa_flex_bundle_versions,acsa_internal.acsa_flex_pdf_versions from public,anon,authenticated,service_role;
insert into acsa_internal.acsa_flex_bundle_versions(source_sha,payload)
select distinct a.source_sha,a.payload from public.acsa_private_assets a join acsa_internal.acsa_flex_modules m on m.source_sha=a.source_sha
where a.id='course-paramedico' and a.mime='application/json' and 'paramedico'=any(a.course_ids);
insert into acsa_internal.acsa_flex_pdf_versions(source_sha,asset_id,title,payload,asset_sha)
select distinct m.source_sha,a.id,a.title,a.payload,a.source_sha from acsa_internal.acsa_flex_modules m
cross join lateral unnest(m.first_pdfs||m.second_pdfs) p(id)
join public.acsa_private_assets a on a.id=p.id and a.mime='application/pdf' and 'paramedico'=any(a.course_ids);

create or replace function acsa_internal.acsa_flex_content_ready()
returns boolean language sql stable security definer set search_path='' as $$
 select (select count(*)=12 from acsa_internal.acsa_flex_modules)
 and not exists(
 select 1 from acsa_internal.acsa_flex_modules m
 where not exists(select 1 from public.acsa_course_units u where u.course_id=m.course_id and u.unit=m.unit and not u.archived)
 or not exists(select 1 from acsa_internal.acsa_flex_bundle_versions v where v.source_sha=m.source_sha)
 or exists(select 1 from unnest(m.first_pdfs||m.second_pdfs) p(id) where not exists(
 select 1 from acsa_internal.acsa_flex_pdf_versions v where v.source_sha=m.source_sha and v.asset_id=p.id))
 )
$$;

-- Mapped units cannot be removed/archived through the ordinary academic editor.
-- Adding new units or editing an existing title does not invalidate old rights.
create function acsa_internal.acsa_flex_guard_mapped_unit()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from acsa_internal.acsa_flex_modules m where m.course_id=old.course_id and m.unit=old.unit) then
  if tg_op='DELETE' then raise exception 'flex_mapped_unit_requires_version_migration';end if;
  if new.archived or new.course_id is distinct from old.course_id or new.unit is distinct from old.unit then raise exception 'flex_mapped_unit_requires_version_migration';end if;
 end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;
revoke all on function acsa_internal.acsa_flex_guard_mapped_unit() from public,anon,authenticated,service_role;
create trigger acsa_flex_mapped_unit_guard before update or delete on public.acsa_course_units for each row execute function acsa_internal.acsa_flex_guard_mapped_unit();

create or replace function public.acsa_flex_block(p_unit integer,p_block integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=acsa_internal.acsa_flex_actor(); m acsa_internal.acsa_flex_modules%rowtype;
 doc jsonb;s jsonb;l jsonb; ids text[]; files jsonb;
begin
 if not acsa_internal.acsa_flex_allowed(uid,p_unit,p_block) then raise exception 'block_locked';end if;
 select * into m from acsa_internal.acsa_flex_modules where course_id='paramedico' and unit=p_unit;
 select convert_from(payload,'UTF8')::jsonb into doc from acsa_internal.acsa_flex_bundle_versions where source_sha=m.source_sha;
 select v into s from jsonb_array_elements(doc->'study') a(v) where v->>'id'=p_unit::text;
 select v into l from jsonb_array_elements(doc->'lessons') a(v) where v->>'module'=p_unit::text;
 if p_block in (3,4) then
 ids:=case when p_block=3 then m.first_pdfs else m.second_pdfs end;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.asset_id,'title',a.title) order by x.n),'[]'::jsonb) into files
 from unnest(ids) with ordinality x(id,n) join acsa_internal.acsa_flex_pdf_versions a on a.source_sha=m.source_sha and a.asset_id=x.id;
 end if;
 return jsonb_build_object('unit',p_unit,'block',p_block,'title',m.title,'content',case p_block
 when 1 then jsonb_build_object('scenario',s->'scenario')
 when 2 then jsonb_build_object('mentor',s->'mentor','questions',s->'questions')
 when 3 then jsonb_build_object('pdfs',files)
 when 4 then jsonb_build_object('pdfs',files)
 when 5 then jsonb_build_object('lesson_title',l->'title','steps',l->'steps')
 when 6 then jsonb_build_object('complete',true,'campus_unit',p_unit)
 end);
end $$;
create or replace function public.acsa_flex_pdf(p_unit integer,p_block integer,p_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=acsa_internal.acsa_flex_actor(); m acsa_internal.acsa_flex_modules%rowtype; v jsonb;
begin
 if p_block not in (3,4) or not acsa_internal.acsa_flex_allowed(uid,p_unit,p_block) then raise exception 'block_locked';end if;
 select * into m from acsa_internal.acsa_flex_modules where course_id='paramedico' and unit=p_unit;
 if p_id is null or not (p_id=any(case when p_block=3 then m.first_pdfs else m.second_pdfs end)) then raise exception 'pdf_not_mapped';end if;
 select jsonb_build_object('title',title,'mime','application/pdf','base64',encode(payload,'base64')) into v
 from acsa_internal.acsa_flex_pdf_versions where source_sha=m.source_sha and asset_id=p_id;
 if v is null then raise exception 'pdf_unavailable';end if;
 return v;
end $$;
revoke all on function public.acsa_flex_block(integer,integer),public.acsa_flex_pdf(integer,integer,text) from public,anon;
grant execute on function public.acsa_flex_block(integer,integer),public.acsa_flex_pdf(integer,integer,text) to authenticated;
do $$begin if not acsa_internal.acsa_flex_content_ready() then raise exception 'flex_version_capture_incomplete';end if;end$$;
commit;
