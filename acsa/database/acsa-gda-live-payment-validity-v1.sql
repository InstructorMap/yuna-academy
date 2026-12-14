begin;
-- Preserve academic records. Document validity is checked at read time against
-- the frozen issuance evidence and the current reconciled payment state.
create or replace function public.acsa_gda_verify(p_code uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('status',case
 when g.status='revoked' or c.revoked_at is not null then 'revoked'
 when not exists (
  select 1 from public.acsa_gda_issue_snapshots s
  join public.acsa_tariff_contracts t on t.id=s.contract_id
    and t.user_id=g.user_id and t.course_id=g.course_id
  where s.package_id=g.id and s.certificate_id=c.id
    and public.acsa_gda_finance_confirmed(t.id)
    and s.payment_evidence=public.acsa_gda_payment_evidence(t.id)
 ) then 'suspended'
 else 'issued' end,
 'course_title',g.course_title,'hours',g.hours,'issued_at',g.issued_at)
 from public.acsa_gda_packages g
 join public.acsa_certificates c on c.id=g.certificate_id and c.user_id=g.user_id and c.course_id=g.course_id
 where g.code=p_code and g.status in ('issued','revoked')),jsonb_build_object('status','not_found'));
$$;
revoke all on function public.acsa_gda_verify(uuid) from public,anon,authenticated;
grant execute on function public.acsa_gda_verify(uuid) to anon,authenticated,service_role;

-- The same check is mandatory at the private Storage boundary, including a
-- direct object request. Existing certificate revocation and ownership apply.
alter policy acsa_gda_documents_read on storage.objects using (
 bucket_id='acsa-gda-documents'
 and (select auth.uid()) is not null
 and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and exists (
  select 1 from public.acsa_gda_packages g
  join public.acsa_certificates c on c.id=g.certificate_id and c.user_id=g.user_id and c.course_id=g.course_id
  where (g.user_id=(select auth.uid()) or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))
  and g.status='issued' and c.revoked_at is null
  and name in(g.id::text||'/diploma.pdf',g.id::text||'/analitico.pdf',g.id::text||'/credencial.pdf',g.id::text||'/credencial-frente.png',g.id::text||'/credencial-dorso.png',g.id::text||'/gda.pdf')
  and public.acsa_gda_verify(g.code)->>'status'='issued'
 )
);
commit;