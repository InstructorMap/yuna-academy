begin;
-- Reconciliation preview. Never posts, releases, reverses or transfers funds.
create function public.acsa_partner_reconciliation_preview(p_actor uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare report jsonb;
begin
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 with charge_matches as (
 select r.id referral_id,r.partner_id,d.id charge_id,d.concept,d.amount_cents,d.paid_at,
 d.status as charge_status,o.status as order_status,e.status as payment_status,
 p.status as partner_status,
 case when d.status='paid' and o.status='paid' and e.status='approved' and o.currency='ARS' and c.currency='ARS' and o.collector_id is not null and o.amount_cents=d.amount_cents and e.amount_cents=d.amount_cents and d.paid_at>=r.created_at and c.created_at>=r.created_at and d.concept<>'gda'
 then public.acsa_partner_commission_calc(d.concept,d.amount_cents,c.registration_cents,c.installment_cents,c.installment_count,r.registration_bps,r.installment_bps) else 0 end as estimate,
 x.id commission_id,x.state commission_state,x.commission_cents booked
 from public.acsa_partner_referrals r join public.acsa_partners p on p.id=r.partner_id
 join public.acsa_tariff_contracts c on c.user_id=r.student_id and c.course_id=r.course_id
 join public.acsa_tariff_charges d on d.contract_id=c.id
 left join public.acsa_tariff_orders o on o.charge_id=d.id and o.paid_payment_id=d.payment_id
 left join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=d.payment_id
 left join public.acsa_partner_commissions x on x.charge_id=d.id
 ), cfg as (select hold_days,operations_enabled from public.acsa_partner_program where id=1)
 select jsonb_build_object('as_of',now(),'currency','ARS','operations_enabled',false,
 'candidates',count(*) filter(where estimate>0 and commission_id is null and partner_status='approved'),
 'candidate_cents',coalesce(sum(estimate) filter(where estimate>0 and commission_id is null and partner_status='approved'),0),
 'holding_cents',coalesce(sum(estimate) filter(where estimate>0 and commission_id is null and partner_status='approved' and paid_at+make_interval(days=>cfg.hold_days)>now()),0),
 'past_hold_cents',coalesce(sum(estimate) filter(where estimate>0 and commission_id is null and partner_status='approved' and paid_at+make_interval(days=>cfg.hold_days)<=now()),0),
 'paid_unmatched',count(*) filter(where charge_status='paid' and concept<>'gda' and estimate=0),
 'commission_review',count(*) filter(where commission_id is not null and commission_state in ('pending','released') and (estimate=0 or booked<>estimate or partner_status<>'approved')),
 'gda_excluded',count(*) filter(where concept='gda' and charge_status='paid'),
 'negative_buckets',(select count(*) from (select partner_id,bucket from public.acsa_partner_ledger group by partner_id,bucket having sum(amount)<0) neg))
 into report from charge_matches cross join cfg;
 return report;
end $$;
revoke all on function public.acsa_partner_reconciliation_preview(uuid) from public,anon,authenticated,service_role;
grant execute on function public.acsa_partner_reconciliation_preview(uuid) to service_role;
do $$ begin if has_function_privilege('authenticated','public.acsa_partner_reconciliation_preview(uuid)','EXECUTE') or (select operations_enabled from public.acsa_partner_program where id=1) then raise exception 'unsafe';end if;end $$;
commit;