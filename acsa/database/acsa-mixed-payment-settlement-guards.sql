-- Reject null provider facts, enforce event ownership after upsert, verify exact refund allocations.
CREATE OR REPLACE FUNCTION acsa_internal.acsa_settle_mixed_order(p_order uuid, p_payment text, p_status text, p_cash bigint, p_refund bigint, p_currency text, p_collector text, p_live boolean)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m acsa_internal.acsa_mixed_orders%rowtype;r public.acsa_partner_coin_reservations%rowtype;d public.acsa_tariff_charges%rowtype;c public.acsa_tariff_contracts%rowtype;o public.acsa_tariff_orders%rowtype;a public.acsa_partners%rowtype; prior uuid; balance bigint; total bigint; reason text;
begin
 if p_payment is null or p_payment !~ '^[0-9]{1,24}$' or p_live is distinct from true or p_currency is distinct from 'ARS' or p_status is null or p_cash is null or p_cash<=0 or p_refund is null or p_refund<0 or p_refund>p_cash or p_status not in ('approved','pending','in_process','authorized','rejected','cancelled','refunded','charged_back','in_mediation') then raise exception 'invalid_payment';end if;
 select * into m from acsa_internal.acsa_mixed_orders where order_id=p_order;
 if not found then return 'unknown_order';end if;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id join public.acsa_tariff_orders y on y.charge_id=x.id where y.id=p_order;
 perform 1 from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=(select charge_id from public.acsa_tariff_orders where id=p_order) for update;
 select * into o from public.acsa_tariff_orders where id=p_order for update;
 select * into r from public.acsa_partner_coin_reservations where id=m.reservation_id;
 select * into a from public.acsa_partners where id=r.partner_id for update;
 select * into r from public.acsa_partner_coin_reservations where id=m.reservation_id for update;
 select * into m from acsa_internal.acsa_mixed_orders where order_id=p_order for update;
 if o.collector_id is null or o.collector_id is distinct from p_collector or p_cash is distinct from o.amount_cents or p_cash<>m.cash_cents or d.amount_cents<>m.gross_cents or r.charge_id<>d.id or r.amount_ac_cents<>m.coin_cents or a.user_id<>c.user_id then return 'mismatch';end if;
 if exists(select 1 from public.acsa_payment_events where payment_id=p_payment) or exists(select 1 from public.acsa_tariff_payment_events where payment_id=p_payment and order_id<>p_order) then raise exception 'payment_already_bound';end if;
 if m.payment_id is not null and m.payment_id<>p_payment then reason:='different_payment';
 elsif m.state='refunded' then return 'already_refunded';
 elsif m.state='review' then return 'review_payment';
 elsif m.state='paid' and p_status='approved' and p_refund=0 then return 'already_applied';
 elsif m.state='paid' and (p_refund>0 or p_status in ('refunded','charged_back','cancelled')) then
  if p_status='refunded' and p_refund=m.cash_cents and r.state='consumed' then
   perform 1 from public.acsa_partner_coin_lots l join public.acsa_partner_coin_allocations x on x.lot_id=l.id where x.reservation_id=r.id order by l.id for update of l;
   if (select coalesce(sum(amount_ac_cents),0) from public.acsa_partner_coin_allocations where reservation_id=r.id)<>m.coin_cents or exists(select 1 from public.acsa_partner_coin_allocations x join public.acsa_partner_coin_lots l on l.id=x.lot_id where x.reservation_id=r.id and (l.partner_id<>a.id or l.expires_at<=now() or l.remaining_ac_cents+x.amount_ac_cents>l.issued_ac_cents)) then reason:='refund_lot_review';
   elsif (select coalesce(sum(amount),0) from public.acsa_partner_ledger where partner_id=a.id and unit='AC_CENT' and bucket='coins') is distinct from (select coalesce(sum(remaining_ac_cents),0) from public.acsa_partner_coin_lots where partner_id=a.id) then reason:='ledger_mismatch';
   else
    update public.acsa_partner_coin_lots l set remaining_ac_cents=l.remaining_ac_cents+x.amount_ac_cents from public.acsa_partner_coin_allocations x where x.reservation_id=r.id and x.lot_id=l.id;
    insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,m.refund_operation,1,'AC_CENT','coins',m.coin_cents,'reversal');
    update public.acsa_partner_coin_reservations set state='restored' where id=r.id;
    update acsa_internal.acsa_mixed_orders set state='refunded',updated_at=now() where order_id=p_order;
    update public.acsa_tariff_orders set status='review' where id=p_order;
    update public.acsa_tariff_charges set status='review' where id=d.id;
    update public.acsa_tariff_payment_events set status='refunded',updated_at=now() where payment_id=p_payment and order_id=p_order;
    return 'review_refund';
   end if;
  else reason:='refund_requires_review';end if;
 elsif m.state='paid' then return 'already_applied';
 elsif p_refund>0 or p_status in ('refunded','charged_back') then reason:='refund_before_settlement';
 elsif p_status<>'approved' then
  insert into public.acsa_tariff_payment_events(payment_id,order_id,status,amount_cents) values(p_payment,p_order,p_status,p_cash) on conflict(payment_id) do update set status=excluded.status,updated_at=now() where acsa_tariff_payment_events.order_id=p_order;
    if not exists(select 1 from public.acsa_tariff_payment_events where payment_id=p_payment and order_id=p_order) then raise exception 'payment_already_bound';end if;
  return 'not_approved';
 else
  if o.status<>'checkout' or d.status<>'pending' or r.state<>'reserved' or r.expires_at<=clock_timestamp() or a.status<>'approved' or not exists(select 1 from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id and status in ('active','completed')) or exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) then reason:='reservation_or_charge_changed';
  else
   perform 1 from public.acsa_partner_coin_lots l join public.acsa_partner_coin_allocations x on x.lot_id=l.id where x.reservation_id=r.id order by l.id for update of l;
   select coalesce(sum(x.amount_ac_cents),0) into total from public.acsa_partner_coin_allocations x where x.reservation_id=r.id;
   select coalesce(sum(amount),0) into balance from public.acsa_partner_ledger where partner_id=a.id and unit='AC_CENT' and bucket='coins';
   if total<>m.coin_cents or balance<m.coin_cents or balance is distinct from (select coalesce(sum(remaining_ac_cents),0) from public.acsa_partner_coin_lots where partner_id=a.id) or exists(select 1 from public.acsa_partner_coin_allocations x join public.acsa_partner_coin_lots l on l.id=x.lot_id where x.reservation_id=r.id and (l.partner_id<>a.id or l.expires_at<=now() or l.remaining_ac_cents<(select coalesce(sum(y.amount_ac_cents),0) from public.acsa_partner_coin_allocations y join public.acsa_partner_coin_reservations z on z.id=y.reservation_id where y.lot_id=l.id and z.state='reserved' and z.expires_at>clock_timestamp()))) then reason:='allocation_or_ledger_changed';
   else
    insert into public.acsa_tariff_payment_events(payment_id,order_id,status,amount_cents) values(p_payment,p_order,'approved',p_cash) on conflict(payment_id) do update set status='approved',updated_at=now() where acsa_tariff_payment_events.order_id=p_order;
    if not exists(select 1 from public.acsa_tariff_payment_events where payment_id=p_payment and order_id=p_order) then raise exception 'payment_already_bound';end if;
    update public.acsa_partner_coin_lots l set remaining_ac_cents=l.remaining_ac_cents-x.amount_ac_cents from public.acsa_partner_coin_allocations x where x.reservation_id=r.id and x.lot_id=l.id;
    insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,m.debit_operation,1,'AC_CENT','coins',-m.coin_cents,'redeem');
    update public.acsa_partner_coin_reservations set state='consumed' where id=r.id;
    update acsa_internal.acsa_mixed_orders set state='paid',payment_id=p_payment,updated_at=now() where order_id=p_order;
    update public.acsa_tariff_orders set status='paid',paid_payment_id=p_payment,paid_at=now() where id=p_order;
    update public.acsa_tariff_charges set status='paid',payment_id=p_payment,paid_at=now() where id=d.id;
    return 'applied';
   end if;
  end if;
 end if;
 -- Ambiguous or unsafe settlement: do not spend or restore credits automatically.
 insert into public.acsa_tariff_payment_events(payment_id,order_id,status,amount_cents) values(p_payment,p_order,p_status,p_cash) on conflict(payment_id) do update set status=excluded.status,updated_at=now() where acsa_tariff_payment_events.order_id=p_order;
    if not exists(select 1 from public.acsa_tariff_payment_events where payment_id=p_payment and order_id=p_order) then raise exception 'payment_already_bound';end if;
 update acsa_internal.acsa_mixed_orders set state='review',review_reason=reason,updated_at=now() where order_id=p_order;
 update public.acsa_tariff_orders set status='review' where id=p_order;
 update public.acsa_tariff_charges set status='review' where id=d.id;
 return 'review_payment';
end $function$
;
-- Ordinary checkout must never reuse a net mixed order.
CREATE OR REPLACE FUNCTION public.acsa_tariff_begin_order(p_user uuid, p_charge uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c public.acsa_tariff_contracts%rowtype;d public.acsa_tariff_charges%rowtype;o public.acsa_tariff_orders%rowtype;e public.acsa_enrollments%rowtype;
begin
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=p_charge and t.user_id=p_user;
 if not found then raise exception 'charge_unavailable';end if;
 select * into e from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 if exists(select 1 from public.acsa_tariff_orders z join public.acsa_tariff_payment_events v on v.order_id=z.id where z.charge_id=d.id and v.status in ('pending','in_process','authorized','in_mediation')) then raise exception 'payment_pending_verification';end if;
 -- Same contract/charge locks as the reservation. Until a net-settlement route
 -- is approved, an active reservation must not coexist with a gross checkout.
 if exists(select 1 from public.acsa_partner_coin_reservations where charge_id=d.id and state='reserved' and expires_at>clock_timestamp()) then raise exception 'coin_reservation_requires_review';end if;
 if d.status<>'pending' or exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) then raise exception 'charge_not_payable';end if;
 if (d.concept in ('registration','full') and e.status<>'pending') or (d.concept='installment' and e.status not in ('active','completed')) or (d.concept='gda' and e.status<>'completed') then raise exception 'academic_status';end if;
 select * into o from public.acsa_tariff_orders where charge_id=d.id and status in ('creating','checkout','paid','review') for update;
 if found then if o.amount_cents<>d.amount_cents then raise exception 'mixed_order_requires_dedicated_checkout';end if; if o.status='checkout' and o.expires_at>now() then return to_jsonb(o)||jsonb_build_object('reuse',true,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);end if;raise exception 'order_review_required';end if;
 insert into public.acsa_tariff_orders(charge_id,amount_cents) values(d.id,d.amount_cents) returning * into o;
 return to_jsonb(o)||jsonb_build_object('reuse',false,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);
end $function$
;
