begin;
-- Diagnostic functions only. RLS and existing grants continue to apply.
create function public.acsa_gda_readiness(p_user uuid,p_course text) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare e public.acsa_enrollments%rowtype;c public.acsa_tariff_contracts%rowtype;
academic_ok boolean;finance_ok boolean:=false;photo_ok boolean;signatures_ok boolean:=false;is_admin boolean;
n bigint; paid_n bigint; total numeric; gda_n bigint; full_n bigint; reg_n bigint; installment_n bigint;
begin
 if (select auth.uid()) is null or coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) then raise exception 'auth_required';end if;
 is_admin:=exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()));
 if p_user is distinct from (select auth.uid()) and not is_admin then raise exception 'forbidden';end if;
 select * into e from public.acsa_enrollments where user_id=p_user and course_id=p_course;
 if not found then return jsonb_build_object('state','no_enrollment','issuance_enabled',false);end if;
 academic_ok:=e.status='completed' and exists(select 1 from public.acsa_certificates x where x.user_id=p_user and x.course_id=p_course and x.revoked_at is null);
 select * into c from public.acsa_tariff_contracts where user_id=p_user and course_id=p_course;
 if found then
 select count(*),count(*) filter(where d.status='paid' and d.paid_at is not null and d.payment_id is not null),coalesce(sum(d.amount_cents),0),count(*) filter(where d.concept='gda' and d.amount_cents=c.gda_cents),count(*) filter(where d.concept='full' and d.amount_cents=c.total_cents),count(*) filter(where d.concept='registration' and d.amount_cents=c.registration_cents),count(*) filter(where d.concept='installment' and d.amount_cents=c.installment_cents)
 into n,paid_n,total,gda_n,full_n,reg_n,installment_n from public.acsa_tariff_charges d where d.contract_id=c.id;
 finance_ok:=n=paid_n and total=c.total_cents and ((c.mode='full' and n=1 and full_n=1) or (c.mode='monthly' and n=c.installment_count+2 and gda_n=1 and reg_n=1 and installment_n=c.installment_count));
 end if;
 photo_ok:=exists(select 1 from storage.objects s where s.bucket_id='acsa-gda-photos' and s.name=p_user::text||'/photo.jpg');
 if is_admin then signatures_ok:=(select count(*)=2 from storage.objects s where s.bucket_id='acsa-gda-signatures' and s.name in ('academic.png','general.png'));end if;
 return jsonb_build_object('state','review','academic_ok',academic_ok,'finance_record_ok',finance_ok,'photo_available',photo_ok,'signatures_available',case when is_admin then signatures_ok else null end,'issuance_enabled',false);
end $$;
revoke all on function public.acsa_gda_readiness(uuid,text) from public,anon,authenticated;
grant execute on function public.acsa_gda_readiness(uuid,text) to authenticated;
create function public.acsa_midas_snapshot() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
 if (select auth.uid()) is null or coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) or not exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())) then raise exception 'admin_required';end if;
 return jsonb_build_object(
 'as_of',now(),'currency','ARS',
 'approved_plans',(select count(*) from public.acsa_tariff_plans where pricing_status='approved'),
 'proposed_plans',(select count(*) from public.acsa_tariff_plans where pricing_status='proposal'),
 'contracts',(select count(*) from public.acsa_tariff_contracts),
 'enrollments_pending',(select count(*) from public.acsa_enrollments where status='pending'),
 'enrollments_active',(select count(*) from public.acsa_enrollments where status='active'),
 'enrollments_completed',(select count(*) from public.acsa_enrollments where status='completed'),
 'pending_charges',(select count(*) from public.acsa_tariff_charges where status='pending'),
 'paid_charges',(select count(*) from public.acsa_tariff_charges where status='paid'),
 'review_charges',(select count(*) from public.acsa_tariff_charges where status='review'),
 'paid_recorded_cents',(select coalesce(sum(amount_cents),0) from public.acsa_tariff_charges where status='paid'),
 'pending_cents',(select coalesce(sum(amount_cents),0) from public.acsa_tariff_charges where status='pending'),
 'review_cents',(select coalesce(sum(amount_cents),0) from public.acsa_tariff_charges where status='review'),
 'benefits_pending',(select count(*) from public.acsa_benefit_requests where status='pending'),
 'benefits_approved',(select count(*) from public.acsa_benefit_requests where status='approved'),
 'referral_codes',(select count(*) from public.acsa_referral_codes),
 'gda_issued',(select count(id) from public.acsa_gda_packages where status='issued'),
 'checkout_enabled',false,'issuance_enabled',false);
end $$;
revoke all on function public.acsa_midas_snapshot() from public,anon,authenticated;
grant execute on function public.acsa_midas_snapshot() to authenticated;
commit;