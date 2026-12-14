with verified_sales as (
select distinct r.id from public.acsa_partner_referrals r join public.acsa_tariff_contracts c on c.user_id=r.student_id and c.course_id=r.course_id and c.created_at>=r.created_at join public.acsa_tariff_charges d on d.contract_id=c.id join public.acsa_tariff_orders o on o.charge_id=d.id and o.paid_payment_id=d.payment_id join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=d.payment_id where d.concept in ('registration','full') and d.status='paid' and o.status='paid' and e.status='approved' and o.currency='ARS' and c.currency='ARS' and o.collector_id is not null and d.amount_cents=o.amount_cents and e.amount_cents=d.amount_cents and d.paid_at>=r.created_at
), balances as (select partner_id,bucket,sum(amount) total from public.acsa_partner_ledger group by 1,2)
select now() as observed_at,to_char(now() at time zone 'America/Argentina/Buenos_Aires','YYYY-MM-DD') as local_day,
(select count(*) from public.acsa_partners where status='pending') as partners_pending,
(select count(*) from public.acsa_partners where status='approved') as partners_approved,
(select count(*) from public.acsa_partners where status='suspended') as partners_suspended,
(select count(*) from public.acsa_partner_referrals) as partners_referral_requests,
(select count(*) from verified_sales) as partners_verified_sales,
(select count(*) from public.acsa_partner_commissions where state='review') as partners_commissions_review,
(select count(*) from public.acsa_partner_payouts where status in ('requested','approved')) as partners_payout_requests,
(select coalesce(sum(total),0) from balances where bucket='pending') as partners_pending_cents,
(select coalesce(sum(total),0) from balances where bucket='available') as partners_available_cents,
(select coalesce(sum(total),0) from balances where bucket='reserved') as partners_reserved_cents,
(select coalesce(sum(remaining_ac_cents),0) from public.acsa_partner_coin_lots where expires_at>now()) as partners_unexpired_ac_cents,
(select count(*) from balances where total<0) as partners_negative_buckets,
(select count(*) from public.acsa_partner_referrals r join public.acsa_partners p on p.id=r.partner_id where r.student_id=p.user_id) as partners_self_referrals,
(select operations_enabled::int from public.acsa_partner_program where id=1) as partners_operations_enabled;
