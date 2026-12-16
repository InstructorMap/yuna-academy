CREATE OR REPLACE FUNCTION public.acsa_my_coin_preview()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
with partner as (select id from public.acsa_partners where user_id=auth.uid() and status='approved' and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)),
cfg as (select p.max_redemption_bps,x.enabled as operations_enabled from public.acsa_partner_program p cross join acsa_internal.acsa_mixed_checkout_control x where p.id=1 and x.id=1),
balance as (select coalesce(sum(greatest(l.remaining_ac_cents-coalesce((select sum(a.amount_ac_cents) from public.acsa_partner_coin_allocations a join public.acsa_partner_coin_reservations r on r.id=a.reservation_id where a.lot_id=l.id and r.state='reserved' and r.expires_at>now()),0),0)),0) as available from public.acsa_partner_coin_lots l join partner p on p.id=l.partner_id where l.expires_at>now()+interval '15 minutes'),
eligible as (select d.id,least(b.available,floor(least(t.installment_cents,d.amount_cents)::numeric*cfg.max_redemption_bps/10000),d.amount_cents-1)::bigint as max_credit_cents,d.amount_cents from public.acsa_tariff_contracts c join public.acsa_tariff_charges d on d.contract_id=c.id join public.acsa_tariff_plans t on t.course_id=c.course_id and t.pricing_status='approved' cross join cfg cross join balance b where c.user_id=auth.uid() and exists(select 1 from partner) and d.concept='installment' and d.status='pending' and not exists(select 1 from public.acsa_tariff_orders o where o.charge_id=d.id) and not exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) and not exists(select 1 from public.acsa_partner_recovery_cases r join partner p on p.id=r.partner_id where r.resolved_at is null))
select jsonb_build_object('eligible_partner',exists(select 1 from partner),'available_ac_cents',b.available,'max_redemption_bps',cfg.max_redemption_bps,'operations_enabled',cfg.operations_enabled,'executable',cfg.operations_enabled and exists(select 1 from partner),'resume',coalesce((select jsonb_agg(jsonb_build_object('id',o.charge_id,'coin_cents',m.coin_cents,'cash_cents',m.cash_cents,'can_resume',o.status='checkout' and r.state='reserved' and r.expires_at>now() and not exists(select 1 from public.acsa_tariff_payment_events v where v.order_id=o.id and v.status in ('pending','in_process','authorized','in_mediation')))) from acsa_internal.acsa_mixed_orders m join public.acsa_tariff_orders o on o.id=m.order_id join public.acsa_partner_coin_reservations r on r.id=m.reservation_id join partner p on p.id=r.partner_id where m.state in ('reserved','review')),'[]'::jsonb),'charges',coalesce((select jsonb_agg(to_jsonb(e)) from eligible e where max_credit_cents>0),'[]'::jsonb)) from balance b cross join cfg
$function$
;
CREATE OR REPLACE FUNCTION public.acsa_my_account_statement()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce(jsonb_agg(jsonb_build_object(
 'course_id',c.course_id,'mode',c.mode,'total_cents',c.total_cents,
 'recorded_paid_cents',coalesce(x.paid,0),'remaining_cents',coalesce(x.remaining,0),
 'review_cents',coalesce(x.review,0),'charges',coalesce(x.items,'[]'::jsonb))
 order by c.course_id),'[]'::jsonb)
from public.acsa_tariff_contracts c
cross join lateral (
 select sum(d.amount_cents) filter(where d.status='paid') paid,
 sum(d.amount_cents) filter(where d.status<>'paid') remaining,
 sum(d.amount_cents) filter(where d.status='review') review,
 jsonb_agg(jsonb_build_object('id',d.id,'concept',d.concept,'sequence',d.sequence,'amount_cents',d.amount_cents,'status',d.status,'paid_at',d.paid_at,
 'cash_paid_cents',case when v.verified then coalesce(m.cash_cents,d.amount_cents) else null end,'coin_paid_cents',case when v.verified then coalesce(m.coin_cents,0) else null end,'verified_mp',coalesce(v.verified,false),'payment_reference',case when v.verified then d.payment_id else null end) order by d.sequence) items
 from public.acsa_tariff_charges d
 left join lateral (select z.cash_cents,z.coin_cents from acsa_internal.acsa_mixed_orders z join public.acsa_tariff_orders o on o.id=z.order_id where o.charge_id=d.id and z.state='paid' and z.payment_id=d.payment_id limit 1) m on true
 left join lateral (select exists(select 1 from public.acsa_tariff_orders o join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=o.paid_payment_id where o.charge_id=d.id and o.status='paid' and d.status='paid' and o.paid_payment_id=d.payment_id and e.status='approved' and o.currency='ARS' and o.collector_id is not null and o.amount_cents=coalesce(m.cash_cents,d.amount_cents) and e.amount_cents=o.amount_cents and d.amount_cents=o.amount_cents+coalesce(m.coin_cents,0)) verified) v on true
 where d.contract_id=c.id
) x
where auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and c.user_id=auth.uid()
$function$
;
CREATE OR REPLACE FUNCTION acsa_internal.acsa_begin_mixed_order(p_actor uuid, p_reservation uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.acsa_partner_coin_reservations%rowtype; d public.acsa_tariff_charges%rowtype;c public.acsa_tariff_contracts%rowtype;a public.acsa_partners%rowtype;o public.acsa_tariff_orders%rowtype;m acsa_internal.acsa_mixed_orders%rowtype;q jsonb;
begin
 if not exists(select 1 from acsa_internal.acsa_mixed_checkout_control where id=1 and enabled for share) then raise exception 'mixed_disabled';end if;
 select * into r from public.acsa_partner_coin_reservations where id=p_reservation;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=r.charge_id;
 if c.id is null or c.user_id is distinct from p_actor then raise exception 'forbidden';end if;
 perform 1 from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=r.charge_id for update;
 select * into a from public.acsa_partners where id=r.partner_id for update;
 select * into r from public.acsa_partner_coin_reservations where id=p_reservation for update;
 select * into m from acsa_internal.acsa_mixed_orders where reservation_id=r.id;
 if found then
  select * into o from public.acsa_tariff_orders where id=m.order_id;
  if m.state='reserved' and r.state='reserved' and r.expires_at>clock_timestamp() and o.status='checkout' and not exists(select 1 from public.acsa_tariff_payment_events v where v.order_id=o.id and v.status in ('pending','in_process','authorized','in_mediation')) then return to_jsonb(o)||jsonb_build_object('reuse',true,'coin_cents',m.coin_cents);end if;
  raise exception 'mixed_order_review';
 end if;
 q:=acsa_internal.acsa_mixed_payment_preflight(r.id);
 insert into public.acsa_tariff_orders(charge_id,amount_cents,expires_at) values(d.id,(q->>'cash_cents')::bigint,r.expires_at) returning * into o;
 insert into acsa_internal.acsa_mixed_orders(order_id,reservation_id,gross_cents,coin_cents,cash_cents) values(o.id,r.id,d.amount_cents,r.amount_ac_cents,o.amount_cents);
 return to_jsonb(o)||jsonb_build_object('reuse',false,'coin_cents',r.amount_ac_cents);
end $function$
;
