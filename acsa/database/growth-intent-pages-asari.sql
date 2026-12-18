-- ASARI ONLY (udvpgthitdxtkicenits): extend ACSA's existing allowlist by the comparator page key.
-- No changes to other tables, roles, grants, RLS, events, retention, or payments.
begin;
alter table public.academic_site_events drop constraint academic_site_events_page_check;
alter table public.academic_site_events add constraint academic_site_events_page_check check (page in ('about','app','benefits','catalog','course_ciencias','course_deportivo','course_geriatria','course_imv','course_instructor','course_obstetricia','course_pap','course_paramedico','course_pediatria','course_pru','course_rcp','course_rescate','course_roe','course_sva','course_tecc','course_trauma','creditos','ecosystem','guide_certificate','guide_checklist','guide_choose','guide_compare','guide_firstaid','guide_online','guide_shifts','guide_simulation','home','institutions','knowledge','orientation','paramedico','programs','resources'));
commit;
