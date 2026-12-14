begin;
-- Both tariff circuits serialize on the same enrollment. Preserve legacy contracts.
create or replace function public.acsa_begin_order(p_user uuid,p_course text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.acsa_enrollments%rowtype; pr public.acsa_course_prices%rowtype; o public.acsa_orders%rowtype; cents bigint;
begin
 select * into e from public.acsa_enrollments where user_id=p_user and course_id=p_course for update;
 if not found or e.status<>'pending' then raise exception 'enrollment_not_pending'; end if;
 if exists(select 1 from public.acsa_tariff_contracts where user_id=p_user and course_id=p_course) then raise exception 'new_tariff_contract_exists';end if;
 select * into o from public.acsa_orders where user_id=p_user and course_id=p_course and status in ('creating','checkout','paid','review') for update;
 if found then
   if o.status='checkout' and o.expires_at>now() then return to_jsonb(o)||jsonb_build_object('reuse',true); end if;
   raise exception 'order_exists_review_required';
 end if;
 select * into pr from public.acsa_course_prices where course_id=p_course and enabled;
 if not found or not exists(select 1 from public.acsa_courses where id=p_course and published) then raise exception 'price_disabled'; end if;
 cents=pr.amount_cents;
 if pr.discount_percent>0 and pr.discount_until>now() then cents=round(cents::numeric*(100-pr.discount_percent)/100); end if;
 insert into public.acsa_orders(user_id,course_id,amount_cents,max_installments) values(p_user,p_course,cents,pr.max_installments) returning * into o;
 return to_jsonb(o)||jsonb_build_object('reuse',false);
end $$;
commit;