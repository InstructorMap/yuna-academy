-- ASARI/registros-whitelabel only (udvpgthitdxtkicenits), NOT YUNA.
-- ACSA's pre-existing standalone events table had no anon INSERT; event_day is GENERATED from created_at UTC.
-- Limit input to the existing public ACSA project and specific event taxonomy.
-- Do not apply this file as a YUNA migration.
begin;
alter table public.academic_site_events add column if not exists source_channel text not null default 'unknown';
alter table public.academic_site_events drop constraint if exists academic_site_events_page_check;
alter table public.academic_site_events add constraint academic_site_events_page_check check (page in ('app','benefits','catalog','course_ciencias','course_deportivo','course_geriatria','course_imv','course_instructor','course_obstetricia','course_pap','course_paramedico','course_pediatria','course_pru','course_rcp','course_rescate','course_roe','course_sva','course_tecc','course_trauma','creditos','ecosystem','guide_certificate','guide_choose','guide_firstaid','guide_online','guide_shifts','guide_simulation','home','institutions','knowledge','orientation','paramedico','programs'));
alter table public.academic_site_events drop constraint if exists academic_site_events_event_key_check;
alter table public.academic_site_events add constraint academic_site_events_event_key_check check (event_key in ('view','campaign_view','program_click','contact_click','area_click','iris_question','tariff_click','orientation_click','orientation_complete','faq_open','regisa_click','catalog_click','guide_click'));
alter table public.academic_site_events drop constraint if exists academic_site_events_zone_check;
alter table public.academic_site_events add constraint academic_site_events_zone_check check (zone in ('page','hero','campaign','catalog','areas','footer','iris','navigation','faq','orientation'));
alter table public.academic_site_events drop constraint if exists academic_site_events_source_channel_check;
alter table public.academic_site_events add constraint academic_site_events_source_channel_check check (source_channel in ('search','ai','social','referral','direct','internal','unknown'));
-- Preserve RLS policy and existing dedup key. Grant only explicitly client-settable columns.
-- Clients cannot select the table or choose timestamp/event day. No service token in client.
alter table public.academic_site_events enable row level security;
grant insert (project_key,session_id,page,event_key,zone,campaign_key,source_channel)
 on public.academic_site_events to anon,authenticated;
-- Existing privacy copy promises 30-day event retention. ACSA-only, no other table.
select cron.schedule('acsa-public-analytics-retention','20 4 * * *',
 $$delete from public.academic_site_events
 where project_key='acsa' and created_at < now()-interval '30 days'$$);
notify pgrst,'reload schema';
commit;
