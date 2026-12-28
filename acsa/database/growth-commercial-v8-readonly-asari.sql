-- Consent-only cohort on the 16 course pages; 7 complete AR days.
-- No identifiers returned. Counts are interest, not payments or enrollments.
with bounds as (
 select (now() at time zone 'America/Argentina/Buenos_Aires')::date as arg_day
), events as (
 select session_id,page,event_key,zone,created_at from public.academic_site_events,bounds
 where project_key='acsa' and page like 'course\_%' escape '\'
 and created_at>=((arg_day-7)::timestamp at time zone 'America/Argentina/Buenos_Aires')
 and created_at<(arg_day::timestamp at time zone 'America/Argentina/Buenos_Aires')
), visits as (
 select session_id,page,min(created_at) as first_view from events where event_key='view' group by session_id,page
), flags as (
 select v.session_id,v.page,
 coalesce(bool_or(e.event_key='iris_question'),false) as iris,
 coalesce(bool_or(e.event_key='tariff_click' and zone in ('hero','catalog','iris')),false) as tariff,
 coalesce(bool_or(e.event_key='contact_click' and zone in ('hero','catalog','iris')),false) as contact
 from visits v join events e on e.session_id=v.session_id and e.page=v.page and e.created_at>=v.first_view
 group by v.session_id,v.page
), bycourse as (
 select page,count(*) as view_sessions,count(*) filter(where iris) as iris_sessions,
 count(*) filter(where tariff) as tariff_sessions,count(*) filter(where contact) as contact_sessions,
 count(*) filter(where tariff or contact) as either_intent_sessions from flags group by page
), persession as (
 select session_id,bool_or(iris) as iris,bool_or(tariff) as tariff,bool_or(contact) as contact from flags group by session_id
), summary as (
 select count(*) as view_sessions,count(*) filter(where iris) as iris_sessions,
 count(*) filter(where tariff) as tariff_sessions,count(*) filter(where contact) as contact_sessions,
 count(*) filter(where tariff or contact) as either_intent_sessions from persession
)
select jsonb_build_object('observed',now(),'window_start',(select arg_day-7 from bounds),
 'window_end_exclusive',(select arg_day from bounds),'summary',(select to_jsonb(summary) from summary),
 'courses',coalesce((select jsonb_agg(to_jsonb(bycourse) order by page) from bycourse),'[]'::jsonb)) as snapshot;
