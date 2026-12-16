-- Read-only production-safe checks; do not create contracts, enrollments, awards or task publications.
select acsa_internal.acsa_flex_content_ready() as content_ready,
 (select count(*) from acsa_internal.acsa_flex_modules) as modules,
 (select count(*) from acsa_internal.acsa_flex_bundle_versions) as frozen_bundles,
 (select count(*) from acsa_internal.acsa_flex_pdf_versions) as frozen_pdfs,
 (select enabled from acsa_internal.acsa_flex_control where id=1) as checkout_enabled;
select count(*) as draft_units,count(distinct course_id) as courses,
 sum(jsonb_array_length(content->'questions')) as formative_questions,
 count(*) filter(where published_at is not null) as published
 from public.acsa_academic_base_drafts;
select public.acsa_rewards_ops_status();
select has_table_privilege('anon','public.acsa_academic_base_drafts','SELECT') as anon_read,
 has_table_privilege('authenticated','public.acsa_academic_base_drafts','UPDATE') as student_direct_edit,
 has_function_privilege('anon','public.acsa_academic_base_publish(text,integer,integer,text)','EXECUTE') as anon_publish,
 has_function_privilege('authenticated','public.acsa_rewards_ops_run()','EXECUTE') as user_ops,
 has_table_privilege('authenticated','acsa_internal.acsa_flex_pdf_versions','SELECT') as direct_flex_pdf;
