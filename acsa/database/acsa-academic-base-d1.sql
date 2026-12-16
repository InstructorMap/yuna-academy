-- Editable staff-only academic baseline. Seed original content privately in DB;
-- do not commit course text or question keys to the public web tree.
begin;
create table public.acsa_academic_base_drafts (
 course_id text not null, unit integer not null, content jsonb not null,
 revision integer not null default 1 check(revision>0),
 edited_by uuid references auth.users(id), edited_at timestamptz,
 published_at timestamptz, published_by uuid references auth.users(id),
 task_id uuid references public.acsa_learning_tasks(id) on delete set null,
 created_at timestamptz not null default now(),
 primary key(course_id,unit),foreign key(course_id,unit) references public.acsa_course_units(course_id,unit),
 check(jsonb_typeof(content)='object' and octet_length(content::text)<40000)
);
alter table public.acsa_academic_base_drafts enable row level security;
revoke all on public.acsa_academic_base_drafts from public,anon,authenticated;
grant select on public.acsa_academic_base_drafts to authenticated;
create policy acsa_academic_base_direction_read on public.acsa_academic_base_drafts for select to authenticated using(
 auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and (
 exists(select 1 from public.acsa_admins where user_id=auth.uid()) or
 exists(select 1 from public.acsa_staff_roles where user_id=auth.uid() and role='director' and active)
 ));
create function acsa_internal.acsa_academic_base_manager()
returns uuid language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not(
 exists(select 1 from public.acsa_admins where user_id=u) or exists(select 1 from public.acsa_staff_roles where user_id=u and role='director' and active)
 ) then raise exception 'forbidden';end if;return u;
end $$;
revoke all on function acsa_internal.acsa_academic_base_manager() from public,anon,authenticated;
create function acsa_internal.acsa_academic_base_validate(d jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare q jsonb; st jsonb;
begin
 if d is null or jsonb_typeof(d)<>'object' or octet_length(d::text)>40000 then return false;end if;
 if coalesce(length(trim(d->>'competency')),0) not between 2 and 2000 or coalesce(length(trim(d->>'scenario')),0) not between 10 and 4000 or coalesce(length(trim(d->>'activity')),0) not between 10 and 7000 then return false;end if;
 if jsonb_typeof(d->'steps') is distinct from 'array' or jsonb_array_length(d->'steps') not between 2 and 12 then return false;end if;
 for st in select value from jsonb_array_elements(d->'steps') loop
 if coalesce(length(trim(st->>'label')),0) not between 1 and 200 or coalesce(length(trim(st->>'text')),0) not between 5 and 4000 then return false;end if;
 end loop;
 if jsonb_typeof(d->'questions') is distinct from 'array' or jsonb_array_length(d->'questions') not between 2 and 12 then return false;end if;
 for q in select value from jsonb_array_elements(d->'questions') loop
 if coalesce(length(trim(q->>'prompt')),0) not between 5 and 1000 or coalesce(length(trim(q->>'explanation')),0) not between 5 and 2500 then return false;end if;
 if jsonb_typeof(q->'options') is distinct from 'array' or jsonb_array_length(q->'options') not between 3 and 5 or coalesce(q->>'correct','') !~ '^[0-4]$' then return false;end if;
 if (q->>'correct')::int>=jsonb_array_length(q->'options') or exists(select 1 from jsonb_array_elements(q->'options') o where jsonb_typeof(o)<>'string' or length(trim(o#>>'{}')) not between 2 and 600) then return false;end if;
 end loop;
 return jsonb_typeof(d->'refs')='array' and jsonb_typeof(d->'sources')='array';
end $$;
revoke all on function acsa_internal.acsa_academic_base_validate(jsonb) from public,anon,authenticated;
create function public.acsa_academic_base_save(p_course text,p_unit integer,p_revision integer,p_content jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_academic_base_manager(); n integer;
begin
 if not coalesce(acsa_internal.acsa_academic_base_validate(p_content),false) then raise exception 'invalid_academic_content';end if;
 update public.acsa_academic_base_drafts set content=p_content,revision=revision+1,edited_by=u,edited_at=now()
 where course_id=p_course and unit=p_unit and revision=p_revision and published_at is null returning revision into n;
 if n is null then raise exception 'draft_changed_or_published';end if;return n;
end $$;
revoke all on function public.acsa_academic_base_save(text,integer,integer,jsonb) from public,anon;
grant execute on function public.acsa_academic_base_save(text,integer,integer,jsonb) to authenticated;

-- Publishing is an explicit review action by an authenticated academic director/admin.
-- The original guides, PDFs, lessons, questions, curricula and simulation assets are never removed.
-- A separate unpublished activity is created for formal teacher correction using the existing LMS.
create function public.acsa_academic_base_publish(p_course text,p_unit integer,p_revision integer,p_confirmation text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_academic_base_manager(); d public.acsa_academic_base_drafts%rowtype;
 t text; doc jsonb; c jsonb; qs jsonb; b bytea; task uuid; tag text; q jsonb;
begin
 if p_confirmation<>'REVISION ACADEMICA COMPLETADA' then raise exception 'confirmation_required';end if;
 select * into d from public.acsa_academic_base_drafts where course_id=p_course and unit=p_unit for update;
 if not found or d.revision<>p_revision or d.published_at is not null then raise exception 'draft_changed_or_published';end if;
 c:=d.content;
 if not coalesce(acsa_internal.acsa_academic_base_validate(c),false) then raise exception 'invalid_academic_content';end if;
 select title into t from public.acsa_course_units where course_id=p_course and unit=p_unit and not archived;
 if not found then raise exception 'inactive_unit';end if;
 select convert_from(payload,'UTF8')::jsonb into doc from public.acsa_private_assets where id='course-'||p_course and mime='application/json' and p_course=any(course_ids) for update;
 if not found or not exists(select 1 from jsonb_array_elements(doc->'program'->'units') j where j->>'id'=p_unit::text) then raise exception 'bundle_unit_not_found';end if;
 tag:='acsa-base-d1-'||p_course||'-'||p_unit;
 select jsonb_agg(v||jsonb_build_object('id',tag||'-q'||n,'track',p_course,'module',p_unit,'difficulty','aplicacion','review','approved','refs',c->'refs') order by n)
 into qs from jsonb_array_elements(c->'questions') with ordinality a(v,n);
 if not exists(select 1 from jsonb_array_elements(coalesce(doc->'study','[]'::jsonb)) x where x->>'id'=p_unit::text) then
 doc:=jsonb_set(doc,'{study}',coalesce(doc->'study','[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',p_unit,'title',t,'scenario',c->>'scenario','mentor',jsonb_build_array(c->>'competency',c->>'activity'),'questions',c->'questions','resources',c->'refs')));
 end if;
 if exists(select 1 from jsonb_array_elements(coalesce(doc->'bank','[]'::jsonb)) x where x->>'id' like tag||'-%') then raise exception 'duplicate_academic_base';end if;
 doc:=jsonb_set(doc,'{bank}',coalesce(doc->'bank','[]'::jsonb)||qs);
 doc:=jsonb_set(doc,'{lessons}',coalesce(doc->'lessons','[]'::jsonb)||jsonb_build_array(jsonb_build_object('module',p_unit,'title','Base complementaria · '||t,'steps',c->'steps','pdfs',c->'refs','source',tag)));
 q:=(qs->0)||jsonb_build_object('scenario',c->>'scenario');
 doc:=jsonb_set(doc,'{cases}',coalesce(doc->'cases','[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',tag,'module',p_unit,'title','Caso de razonamiento · '||t,'refs',c->'refs','stages',jsonb_build_array(q))));
 b:=convert_to(doc::text,'UTF8');
 update public.acsa_private_assets set payload=b,source_sha=encode(sha256(b),'hex') where id='course-'||p_course;
 -- Existing task stays draft; no official grades, actual clinical evaluation or GDA are fabricated.
 insert into public.acsa_learning_tasks(course_id,unit,title,kind,instructions,published,created_by)
 values(p_course,p_unit,left('Actividad integradora · '||t,200),'practice',c->>'activity',false,u) returning id into task;
 update public.acsa_academic_base_drafts set published_at=now(),published_by=u,task_id=task where course_id=p_course and unit=p_unit;
 return jsonb_build_object('published',true,'task_prepared',true);
end $$;
revoke all on function public.acsa_academic_base_publish(text,integer,integer,text) from public,anon;
grant execute on function public.acsa_academic_base_publish(text,integer,integer,text) to authenticated;
commit;
