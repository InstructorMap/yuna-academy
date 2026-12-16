CREATE OR REPLACE FUNCTION public.acsa_partner_release_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_admins where user_id=auth.uid()) then raise exception 'admin_required';end if;
 return jsonb_build_object('pending_commissions',(select count(*) from public.acsa_partner_commissions where state='pending'),
 'mature_pending',(select count(*) from public.acsa_partner_commissions where state='pending' and available_after<=now()),
 'released_commissions',(select count(*) from public.acsa_partner_commissions where state='released'),
 'reversed_commissions',(select count(*) from public.acsa_partner_commissions where state='reversed'),
 'finance_issues',(select count(*) from acsa_internal.acsa_partner_finance_issues where resolved_at is null),
 'promo_available_cents',(select approved_cents-issued_cents from public.acsa_partner_promo_budget where id=1),
 'payout_requests',(select count(*) from public.acsa_partner_payouts where status='requested'),
 'queue',coalesce((select jsonb_agg(to_jsonb(q)) from (
select c.id commission_id,o.id order_id,t.course_id,a.code partner_code,c.state,c.commission_cents,c.eligible_cents,c.available_after,
case when d.status<>'paid' or o.status<>'paid' or e.status is distinct from 'approved' then 'review' else 'mature' end as reason
from public.acsa_partner_commissions c join public.acsa_tariff_charges d on d.id=c.charge_id join public.acsa_tariff_contracts t on t.id=d.contract_id join public.acsa_partners a on a.id=c.partner_id join public.acsa_tariff_orders o on o.charge_id=d.id and o.paid_payment_id=c.payment_id left join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=c.payment_id
where c.state in ('pending','released') and ((c.state='pending' and c.available_after<=now()) or d.status<>'paid' or o.status<>'paid' or e.status is distinct from 'approved')
order by c.available_after limit 100) q),'[]'::jsonb),
 'global_transfer_enabled',false,
 'conversion_enabled',(select conversion_enabled from acsa_internal.acsa_partner_wallet_control),
 'request_enabled',(select request_enabled from acsa_internal.acsa_partner_wallet_control));
end $function$
;
