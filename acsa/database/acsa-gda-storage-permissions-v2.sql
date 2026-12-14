begin;
grant select(certificate_id) on public.acsa_gda_packages to authenticated;
alter policy acsa_gda_photo_read on storage.objects using (
 bucket_id='acsa-gda-photos' and (select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and name ~ '^[0-9a-f-]{36}/photo[.]jpg$' and
 ((storage.foldername(name))[1]=(select auth.uid())::text or exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))
);
create policy acsa_gda_photo_remove on storage.objects for delete to authenticated using (
 bucket_id='acsa-gda-photos' and name=(select auth.uid())::text||'/photo.jpg' and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
);
create policy acsa_gda_signature_remove on storage.objects for delete to authenticated using (
 bucket_id='acsa-gda-signatures' and name in ('academic.png','general.png') and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))
);
commit;