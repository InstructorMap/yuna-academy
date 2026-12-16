-- Protect legacy course bundles from direct download and expose only paid-module slices.
create or replace function acsa_internal.acsa_asset_financial_allowed(p_id text,p_mime text,p_courses text[])
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid text; doc jsonb;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then return false;end if;
 if exists(select 1 from public.acsa_admins where user_id=uid) or exists(select 1 from public.acsa_staff_roles where user_id=uid and role='director' and active) then return true;end if;
 foreach cid in array coalesce(p_courses,array[]::text[]) loop
  if acsa_internal.acsa_financial_unit_allowed(cid,null) then return true;end if;
  if p_mime='application/pdf' then
   select convert_from(payload,'UTF8')::jsonb into doc from public.acsa_private_assets where id='course-'||cid and mime='application/json';
   if exists(select 1 from jsonb_array_elements(coalesce(doc->'program'->'units','[]'::jsonb)) u where u->>'id'~'^[0-9]{1,6}$' and acsa_internal.acsa_financial_unit_allowed(cid,(u->>'id')::integer) and (coalesce(u->'requiredDraft','[]'::jsonb)?p_id or coalesce(u->'supplemental','[]'::jsonb)?p_id)) then return true;end if;
  end if;
 end loop;
 return false;
end $$;
revoke all on function acsa_internal.acsa_asset_financial_allowed(text,text,text[]) from public,anon;
grant execute on function acsa_internal.acsa_asset_financial_allowed(text,text,text[]) to authenticated;
create policy acsa_legacy_asset_financial_gate on public.acsa_private_assets as restrictive for select to authenticated using (acsa_internal.acsa_asset_financial_allowed(id,mime,course_ids));

create or replace function acsa_internal.acsa_partial_course_bundle(p_course text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); doc jsonb; units jsonb; allowed integer[]; refs text[]; program jsonb; result jsonb; k text;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_enrollments where user_id=uid and course_id=p_course and status='active') then return null;end if;
 if not exists(select 1 from public.acsa_tariff_contracts where user_id=uid and course_id=p_course and mode='monthly') then return null;end if;
 select convert_from(payload,'UTF8')::jsonb into doc from public.acsa_private_assets where id='course-'||p_course and p_course=any(course_ids) and mime='application/json';
 if doc is null then return null;end if;
 select coalesce(array_agg(unit),array[]::integer[]) into allowed from public.acsa_course_units where course_id=p_course and not archived and acsa_internal.acsa_financial_unit_allowed(p_course,unit);
 select coalesce(jsonb_agg(u order by ord),'[]'::jsonb) into units from jsonb_array_elements(coalesce(doc->'program'->'units','[]'::jsonb)) with ordinality a(u,ord) where u->>'id'~'^[0-9]{1,6}$' and (u->>'id')::integer=any(allowed);
 select coalesce(array_agg(distinct r),array[]::text[]) into refs from jsonb_array_elements(units) u cross join lateral jsonb_array_elements_text(coalesce(u->'requiredDraft','[]'::jsonb)||coalesce(u->'supplemental','[]'::jsonb)||coalesce(u->'audiovisual','[]'::jsonb)) r;
 program:=jsonb_build_object('id',p_course,'title',doc->'program'->'title','units',units);
 result:=jsonb_build_object('program',program,'tutor','{}'::jsonb,'rhythms','[]'::jsonb);
 foreach k in array array['bank','cases','lessons','simulation','study','resources','video'] loop
  result:=result||jsonb_build_object(k,(select coalesce(jsonb_agg(v order by ord),'[]'::jsonb) from jsonb_array_elements(coalesce(doc->k,'[]'::jsonb)) with ordinality a(v,ord)
   where case when k in ('resources','video') then v->>'id'=any(refs)
   when k='study' then case when v->>'id'~'^[0-9]{1,6}$' then (v->>'id')::integer=any(allowed) else false end
   else case when v->>'module'~'^[0-9]{1,6}$' then (v->>'module')::integer=any(allowed) else false end end));
 end loop;
 return result;
end $$;
revoke all on function acsa_internal.acsa_partial_course_bundle(text) from public,anon,authenticated;
create or replace function public.acsa_partial_course_bundle(p_course text)
returns jsonb language sql stable security definer set search_path='' as $$ select acsa_internal.acsa_partial_course_bundle(p_course) $$;
revoke all on function public.acsa_partial_course_bundle(text) from public,anon;
grant execute on function public.acsa_partial_course_bundle(text) to authenticated;
