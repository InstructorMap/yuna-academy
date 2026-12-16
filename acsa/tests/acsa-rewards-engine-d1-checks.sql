-- Read-only SQL checks; run after both D1 migrations. No purchases or test users.
select acsa_internal.acsa_rewards_cap(7500000,7500000,'monthly',0,'installment','paramedico',2000)=1500000 as param_cap,
 acsa_internal.acsa_rewards_cap(7500000,6000000,'monthly',20,'installment','paramedico',2000)=0 as no_double_discount,
 acsa_internal.acsa_rewards_cap(7500000,7500000,'full',20,'full','paramedico',2000)=0 as no_full,
 acsa_internal.acsa_rewards_cap(7500000,7500000,'flexible',0,'installment','paramedico',2000)=0 as no_flex,
 acsa_internal.acsa_rewards_cap(7500000,7500000,'monthly',0,'gda','paramedico',2000)=0 as no_gda,
 acsa_internal.acsa_rewards_cap(5000000,5000000,'monthly',0,'registration','rcp',2000)=1000000 as cross_course,
 acsa_internal.acsa_rewards_budget_limit(300000000,40000000,500)=15000000 as five_percent,
 acsa_internal.acsa_rewards_budget_limit(300000000,40000000,1000)=30000000 as ten_percent,
 acsa_internal.acsa_rewards_budget_limit(300000000,0,500)=0 as no_approved_budget;
select public.acsa_rewards_treasury();
with f as(select public.acsa_rewards_flex_preview('paramedico') j)
select j->>'checkout_enabled' as checkout_enabled,jsonb_array_length(j->'modules') as modules,
 (select count(*) from jsonb_array_elements(j->'modules') m cross join lateral jsonb_array_elements(m->'blocks') b) as blocks,
 (select sum((b->>'cents')::bigint) from jsonb_array_elements(j->'modules') m cross join lateral jsonb_array_elements(m->'blocks') b) as total_cents from f;
select proname,has_function_privilege('anon',p.oid,'EXECUTE') anon_allowed,has_function_privilege('authenticated',p.oid,'EXECUTE') student_allowed,
 has_function_privilege('service_role',p.oid,'EXECUTE') service_allowed
from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (proname like 'acsa_rewards_%' or proname='acsa_tariff_dispatch_settlement') order by 1;
select count(*) as rewards_private_tables,count(*) filter(where rowsecurity) as rls_enabled from pg_tables where schemaname='acsa_internal' and tablename like 'acsa_rewards_%';
