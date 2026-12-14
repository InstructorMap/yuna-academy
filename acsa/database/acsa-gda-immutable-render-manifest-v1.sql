begin;
-- Freeze the generated bundle before the first upload. Existing issued files are not modified.
alter table public.acsa_gda_issue_snapshots add column render_manifest jsonb;
grant update(render_manifest) on public.acsa_gda_issue_snapshots to service_role;
create function public.acsa_gda_manifest_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.render_manifest is not null and new.render_manifest is distinct from old.render_manifest then raise exception 'manifest_immutable';end if;
 return new;
end $$;
revoke all on function public.acsa_gda_manifest_guard() from public,anon,authenticated;
create trigger acsa_gda_manifest_guard before update of render_manifest on public.acsa_gda_issue_snapshots for each row execute function public.acsa_gda_manifest_guard();
create function public.acsa_gda_bind_manifest(p_package uuid,p_admin uuid,p_manifest jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare g public.acsa_gda_packages%rowtype;s public.acsa_gda_issue_snapshots%rowtype;
begin
 if not coalesce((select issuance_enabled from public.acsa_gda_release_control where singleton),false) then raise exception 'issuance_disabled';end if;
 if not exists(select 1 from public.acsa_admins where user_id=p_admin) then raise exception 'admin_required';end if;
 if p_manifest is null or jsonb_typeof(p_manifest)<>'object' then raise exception 'invalid_manifest';end if;
 if (select count(*) from jsonb_each(p_manifest))<>4 or exists(select 1 from jsonb_each(p_manifest) e where e.key not in ('diploma.pdf','analitico.pdf','credencial.pdf','gda.pdf') or jsonb_typeof(e.value)<>'string' or (e.value#>>'{}') !~ '^[0-9a-f]{64}$') then raise exception 'invalid_manifest';end if;
 select * into g from public.acsa_gda_packages where id=p_package for update;
 if not found or g.status<>'draft' then raise exception 'draft_required';end if;
 select * into s from public.acsa_gda_issue_snapshots where package_id=p_package for update;
 if not found or s.approved_by is distinct from p_admin then raise exception 'review_required';end if;
 if s.render_manifest is not null and s.render_manifest is distinct from p_manifest then raise exception 'manifest_changed';end if;
 if s.render_manifest is null then update public.acsa_gda_issue_snapshots set render_manifest=p_manifest where package_id=p_package;end if;
 return true;
end $$;
revoke all on function public.acsa_gda_bind_manifest(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.acsa_gda_bind_manifest(uuid,uuid,jsonb) to service_role;
create or replace function public.acsa_gda_finalize_issue(p_package uuid,p_admin uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare g public.acsa_gda_packages%rowtype;s public.acsa_gda_issue_snapshots%rowtype;j jsonb;n int;u uuid;cid text;
begin
 if not coalesce((select issuance_enabled from public.acsa_gda_release_control where singleton),false) then raise exception 'issuance_disabled';end if;
 select user_id,course_id into u,cid from public.acsa_gda_packages where id=p_package;
 if not found then raise exception 'draft_required';end if;
 perform 1 from public.acsa_enrollments where user_id=u and course_id=cid for update;
 select * into g from public.acsa_gda_packages where id=p_package for update;
 if g.status<>'draft' then raise exception 'draft_required';end if;
 select * into s from public.acsa_gda_issue_snapshots where package_id=g.id;
 if not found or s.approved_by<>p_admin then raise exception 'review_required';end if;
 if s.render_manifest is null then raise exception 'render_manifest_required';end if;
 j:=public.acsa_gda_issue_check(g.user_id,g.course_id,p_admin);
 if not ((j->>'academic_ok')::boolean and (j->>'finance_confirmed')::boolean and (j->>'photo_available')::boolean and (j->>'signatures_available')::boolean and (j->>'evidence_complete')::boolean) then raise exception 'requirements_changed';end if;
 if s.certificate_id<>(j->>'certificate_id')::uuid or s.contract_id<>(j->>'contract_id')::uuid or s.academic_evidence is distinct from j->'academic_evidence' or s.payment_evidence is distinct from public.acsa_gda_payment_evidence(s.contract_id) then raise exception 'evidence_changed';end if;
 select count(*) into n from storage.objects where bucket_id='acsa-gda-documents' and name in(g.id::text||'/diploma.pdf',g.id::text||'/analitico.pdf',g.id::text||'/credencial.pdf',g.id::text||'/gda.pdf') and metadata->>'mimetype'='application/pdf' and case when metadata->>'size' ~ '^[0-9]+$' then (metadata->>'size')::numeric between 100 and 20971520 else false end;
 if n<>4 then raise exception 'pdf_bundle_incomplete';end if;
 update public.acsa_gda_packages set status='issued',issued_at=now() where id=g.id returning * into g;
 return jsonb_build_object('status','issued','package_id',g.id,'code',g.code,'issued_at',g.issued_at);
end $$;
commit;