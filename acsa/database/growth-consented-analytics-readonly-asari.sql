-- ASARI ONLY; no event IDs, UUIDs, referrers, user IDs, or individual rows returned.
-- Previous seven complete Argentina calendar days. Source is a coarse signal, not proof of organic attribution.
with bounds as (
 select (now() at time zone 'America/Argentina/Buenos_Aires')::date as arg_day
), events as (
 select session_id,page,event_key,source_channel,event_day from public.academic_site_events,bounds
 where project_key='acsa' and created_at >= ((arg_day-7)::timestamp at time zone 'America/Argentina/Buenos_Aires')
 and created_at < (arg_day::timestamp at time zone 'America/Argentina/Buenos_Aires')
), counts as (
 select count(*) as events,
 count(distinct session_id) filter(where event_key='view') as consented_browsing_sessions,
 count(distinct session_id) filter(where event_key='program_click') as program_click_sessions,
 count(distinct session_id) filter(where event_key='tariff_click') as tariff_intent_sessions,
 count(distinct session_id) filter(where event_key='contact_click') as contact_click_sessions,
 count(distinct session_id) filter(where event_key='faq_open') as faq_open_sessions,
 count(distinct session_id) filter(where event_key='orientation_complete') as orientation_complete_sessions,
 count(distinct session_id) filter(where event_key='regisa_click') as regisa_click_sessions
 from events
), channels as (
 select source_channel,count(distinct session_id) filter(where event_key='view') as consented_sessions
 from events group by source_channel
), pages as (
 select page,count(distinct session_id) as consented_sessions from events where event_key='view' group by page
)
select jsonb_build_object('observed',now(),'window_start',(select arg_day-7 from bounds),'window_end_exclusive',(select arg_day from bounds),
'counts',(select to_jsonb(counts) from counts),
'channels',coalesce((select jsonb_agg(to_jsonb(channels) order by source_channel) from channels),'[]'::jsonb),
'pages',coalesce((select jsonb_agg(to_jsonb(pages) order by page) from pages),'[]'::jsonb)) as snapshot;
