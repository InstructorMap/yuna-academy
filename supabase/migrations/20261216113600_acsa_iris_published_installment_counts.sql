create function public.acsa_iris_installments() returns table(course_id text,installments integer)
language sql stable security definer set search_path='' as $$
 select c.id::text,p.installment_count::integer from public.acsa_courses c
 join public.acsa_tariff_plans p on p.course_id=c.id
 where c.published and p.pricing_status='approved' and p.installment_count>0;
$$;
revoke all on function public.acsa_iris_installments() from public;
grant execute on function public.acsa_iris_installments() to anon,authenticated;