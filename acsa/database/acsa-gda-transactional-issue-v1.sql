begin;
create table public.acsa_gda_release_control (
 singleton boolean primary key default true check(singleton),
 issuance_enabled boolean not null default false
);
insert into public.acsa_gda_release_control(singleton,issuance_enabled) values(true,false);
alter table public.acsa_gda_release_control enable row level security;
revoke all on public.acsa_gda_release_control from public,anon,authenticated,service_role;
grant select on public.acsa_gda_release_control to service_role;

create function public.acsa_gda_payment_evidence(p_contract uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('charge_id',d.id,'concept',d.concept,'sequence',d.sequence,'amount_cents',d.amount_cents,'payment_id',d.payment_id,'order_id',o.id,'paid_at',d.paid_at) order by d.sequence),'[]'::jsonb)
 from public.acsa_tariff_charges d join public.acsa_tariff_orders o on o.charge_id=d.id and o.paid_payment_id=d.payment_id
 where d.contract_id=p_contract and d.status='paid' and o.status='paid'
$$;

create function public.acsa_gda_reserve_issue(p_user uuid,p_course text,p_admin uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare j jsonb;g public.acsa_gda_packages%rowtype;c public.acsa_certificates%rowtype;s public.acsa_gda_issue_snapshots%rowtype;pay jsonb;
begin
 if not coalesce((select issuance_enabled from public.acsa_gda_release_control where singleton),false) then raise exception 'issuance_disabled';end if;
 perform 1 from public.acsa_enrollments where user_id=p_user and course_id=p_course for update;
 if not found then raise exception 'no_enrollment';end if;
 j:=public.acsa_gda_issue_check(p_user,p_course,p_admin);
 if not ((j->>'academic_ok')::boolean and (j->>'finance_confirmed')::boolean and (j->>'photo_available')::boolean and (j->>'signatures_available')::boolean and (j->>'evidence_complete')::boolean) then raise exception 'requirements_incomplete';end if;
 select * into c from public.acsa_certificates where id=(j->>'certificate_id')::uuid and revoked_at is null;
 if not found or nullif(btrim(c.holder_name),'') is null or c.hours<=0 then raise exception 'certificate_unavailable';end if;
 pay:=public.acsa_gda_payment_evidence((j->>'contract_id')::uuid);
 select * into g from public.acsa_gda_packages where user_id=p_user and course_id=p_course for update;
 if found then
  if g.status<>'draft' then raise exception 'package_already_registered';end if;
  select * into s from public.acsa_gda_issue_snapshots where package_id=g.id;
  if not found or s.approved_by<>p_admin or s.certificate_id<>c.id or s.contract_id<>(j->>'contract_id')::uuid or s.academic_evidence is distinct from j->'academic_evidence' or s.payment_evidence is distinct from pay then raise exception 'draft_requires_review';end if;
 else
  insert into public.acsa_gda_packages(user_id,course_id,certificate_id,payment_reference,course_title,hours) values(p_user,p_course,c.id,j->>'contract_id',c.course_title,c.hours) returning * into g;
  insert into public.acsa_gda_issue_snapshots(package_id,certificate_id,contract_id,approved_by,academic_evidence,payment_evidence) values(g.id,c.id,(j->>'contract_id')::uuid,p_admin,j->'academic_evidence',pay);
 end if;
 return jsonb_build_object('package_id',g.id,'code',g.code,'holder_name',c.holder_name,'course_title',c.course_title,'hours',c.hours,'academic_evidence',j->'academic_evidence','certificate_issued_at',c.issued_at,'reserved_at',g.created_at);
end $$;

create function public.acsa_gda_finalize_issue(p_package uuid,p_admin uuid) returns jsonb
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
 j:=public.acsa_gda_issue_check(g.user_id,g.course_id,p_admin);
 if not ((j->>'academic_ok')::boolean and (j->>'finance_confirmed')::boolean and (j->>'photo_available')::boolean and (j->>'signatures_available')::boolean and (j->>'evidence_complete')::boolean) then raise exception 'requirements_changed';end if;
 if s.certificate_id<>(j->>'certificate_id')::uuid or s.contract_id<>(j->>'contract_id')::uuid or s.academic_evidence is distinct from j->'academic_evidence' or s.payment_evidence is distinct from public.acsa_gda_payment_evidence(s.contract_id) then raise exception 'evidence_changed';end if;
 select count(*) into n from storage.objects where bucket_id='acsa-gda-documents' and name in(g.id::text||'/diploma.pdf',g.id::text||'/analitico.pdf',g.id::text||'/credencial.pdf',g.id::text||'/gda.pdf') and metadata->>'mimetype'='application/pdf' and case when metadata->>'size' ~ '^[0-9]+$' then (metadata->>'size')::numeric between 100 and 20971520 else false end;
 if n<>4 then raise exception 'pdf_bundle_incomplete';end if;
 update public.acsa_gda_packages set status='issued',issued_at=now() where id=g.id returning * into g;
 return jsonb_build_object('status','issued','package_id',g.id,'code',g.code,'issued_at',g.issued_at);
end $$;

revoke all on function public.acsa_gda_payment_evidence(uuid),public.acsa_gda_reserve_issue(uuid,text,uuid),public.acsa_gda_finalize_issue(uuid,uuid) from public,anon,authenticated;
grant execute on function public.acsa_gda_payment_evidence(uuid),public.acsa_gda_reserve_issue(uuid,text,uuid),public.acsa_gda_finalize_issue(uuid,uuid) to service_role;
commit;