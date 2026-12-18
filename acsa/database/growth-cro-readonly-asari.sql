-- ASARI only. Read-only, previous seven complete Argentina calendar days.
-- Consent-only navigation intent. Aggregate counts, no event IDs, user IDs, URLs or session identifiers returned.
with bounds as (
 select (now() at time zone 'America/Argentina/Buenos_Aires')::date as arg_day
), events as (
 select session_id, page, event_key, created_at
 from public.academic_site_events,bounds
 where project_key='acsa'
   and created_at >= ((arg_day-7)::timestamp at time zone 'America/Argentina/Buenos_Aires')
   and created_at < (arg_day::timestamp at time zone 'America/Argentina/Buenos_Aires')
), first_views as (
 select session_id,min(created_at) as first_view
 from events where event_key='view' group by session_id
), session_flags as (
 select v.session_id,
 coalesce(bool_or(e.event_key='program_click'),false) as program_intent,
 coalesce(bool_or(e.event_key='view' and e.page like 'course\_%' escape '\'),false) as course_view,
 coalesce(bool_or(e.event_key='tariff_click'),false) as tariff_intent,
 coalesce(bool_or(e.event_key='contact_click'),false) as contact_intent
 from first_views v join events e on e.session_id=v.session_id and e.created_at>=v.first_view
 group by v.session_id
), course_views as (
 select session_id,page,min(created_at) as first_view
 from events where event_key='view' and page like 'course\_%' escape '\'
 group by session_id,page
), course_flags as (
 select v.session_id,v.page,
 coalesce(bool_or(e.event_key='tariff_click'),false) as tariff_intent,
 coalesce(bool_or(e.event_key='contact_click'),false) as contact_intent
 from course_views v join events e on e.session_id=v.session_id and e.page=v.page and e.created_at>=v.first_view
 group by v.session_id,v.page
), summary as (
 select count(*) as view_sessions,
 count(*) filter(where program_intent) as program_click_sessions,
 count(*) filter(where course_view) as course_view_sessions,
 count(*) filter(where tariff_intent) as tariff_click_sessions,
 count(*) filter(where contact_intent) as contact_click_sessions,
 count(*) filter(where tariff_intent or contact_intent) as either_intent_sessions,
 count(*) filter(where tariff_intent and contact_intent) as both_intent_sessions
 from session_flags
), courses as (
 select page,count(*) as view_sessions,
 count(*) filter(where tariff_intent) as tariff_click_sessions,
 count(*) filter(where contact_intent) as contact_click_sessions,
 count(*) filter(where tariff_intent or contact_intent) as either_intent_sessions
 from course_flags group by page
)
select jsonb_build_object('observed',now(),
 'window_start',(select arg_day-7 from bounds),
 'window_end_exclusive',(select arg_day from bounds),
 'summary',(select to_jsonb(summary) from summary),
 'courses',coalesce((select jsonb_agg(to_jsonb(courses) order by page) from courses),'[]'::jsonb)) as snapshot;
