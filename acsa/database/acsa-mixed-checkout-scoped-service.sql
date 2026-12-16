-- Scoped release: the global partner payout/conversion prohibition remains unchanged.
CREATE OR REPLACE FUNCTION acsa_internal.acsa_reserve_mixed_credit(p_actor uuid, p_charge uuid, p_amount bigint, p_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare cfg public.acsa_partner_program%rowtype; c public.acsa_tariff_contracts%rowtype; d public.acsa_tariff_charges%rowtype; a public.acsa_partners%rowtype; old public.acsa_partner_coin_reservations%rowtype; r uuid; l record; remaining bigint; take bigint; until_at timestamptz; cap bigint;
begin
 select * into cfg from public.acsa_partner_program where id=1 for share;
 if not found or not exists(select 1 from acsa_internal.acsa_mixed_checkout_control where id=1 and enabled for share) then raise exception 'mixed_disabled';end if;
 if p_actor is null or p_charge is null or p_key is null or p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_request';end if;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=p_charge for update of t;
 if not found or c.user_id<>p_actor then raise exception 'forbidden';end if;
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 select * into a from public.acsa_partners where user_id=p_actor for update;
 if not found or a.status<>'approved' then raise exception 'forbidden';end if;
 select * into old from public.acsa_partner_coin_reservations where partner_id=a.id and request_key=p_key;
 if found then
  if old.charge_id<>p_charge or old.amount_ac_cents<>p_amount then raise exception 'idempotency_conflict';end if;
  return jsonb_build_object('reservation_id',old.id,'state',case when old.state='reserved' and old.expires_at<=clock_timestamp() then 'expired' else old.state end,'credit_ac_cents',old.amount_ac_cents,'cash_due_preview_cents',old.gross_cents-old.amount_ac_cents,'executable',false);
 end if;
 if exists(select 1 from public.acsa_partner_recovery_cases where partner_id=a.id and resolved_at is null) then raise exception 'financial_review_required';end if;
 if d.concept<>'installment' or d.status<>'pending' or d.amount_cents<=p_amount or exists(select 1 from public.acsa_tariff_orders where charge_id=d.id) then raise exception 'charge_ineligible';end if;
 if not exists(select 1 from public.acsa_tariff_plans where course_id=c.course_id and pricing_status='approved') then raise exception 'price_unavailable';end if;
 -- Conservative cap on the lower of current approved list and contracted net installment.
 select floor(least(installment_cents,d.amount_cents)::numeric*cfg.max_redemption_bps/10000)::bigint into cap from public.acsa_tariff_plans where course_id=c.course_id and pricing_status='approved';
 if cap is null or p_amount>cap then raise exception 'redemption_limit';end if;
 update public.acsa_partner_coin_reservations set state='expired' where partner_id=a.id and state='reserved' and expires_at<=clock_timestamp();
 if exists(select 1 from public.acsa_partner_coin_reservations where charge_id=d.id and state='reserved') then raise exception 'reservation_exists';end if;
 until_at:=clock_timestamp()+interval '15 minutes';
 insert into public.acsa_partner_coin_reservations(partner_id,charge_id,request_key,amount_ac_cents,gross_cents,expires_at) values(a.id,d.id,p_key,p_amount,d.amount_cents,until_at) returning id into r;
 remaining:=p_amount;
 for l in
  select cl.id,cl.remaining_ac_cents,coalesce((select sum(al.amount_ac_cents) from public.acsa_partner_coin_allocations al join public.acsa_partner_coin_reservations re on re.id=al.reservation_id where al.lot_id=cl.id and re.state='reserved' and re.expires_at>clock_timestamp()),0)::bigint as reserved
  from public.acsa_partner_coin_lots cl where cl.partner_id=a.id and cl.expires_at>until_at and cl.remaining_ac_cents>0 order by cl.expires_at,cl.id for update of cl
 loop
  take:=least(remaining,greatest(l.remaining_ac_cents-l.reserved,0));
  if take>0 then insert into public.acsa_partner_coin_allocations values(r,l.id,take);remaining:=remaining-take;end if;
  exit when remaining=0;
 end loop;
 if remaining<>0 then raise exception 'insufficient_coins';end if;
 return jsonb_build_object('reservation_id',r,'state','reserved','credit_ac_cents',p_amount,'cash_due_preview_cents',d.amount_cents-p_amount,'executable',false);
end $function$
;
revoke all on function acsa_internal.acsa_reserve_mixed_credit(uuid,uuid,bigint,uuid) from public,anon,authenticated;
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
  if m.state='reserved' and r.state='reserved' and r.expires_at>clock_timestamp() and o.status='checkout' then return to_jsonb(o)||jsonb_build_object('reuse',true,'coin_cents',m.coin_cents);end if;
  raise exception 'mixed_order_review';
 end if;
 q:=acsa_internal.acsa_mixed_payment_preflight(r.id);
 insert into public.acsa_tariff_orders(charge_id,amount_cents,expires_at) values(d.id,(q->>'cash_cents')::bigint,r.expires_at) returning * into o;
 insert into acsa_internal.acsa_mixed_orders(order_id,reservation_id,gross_cents,coin_cents,cash_cents) values(o.id,r.id,d.amount_cents,r.amount_ac_cents,o.amount_cents);
 return to_jsonb(o)||jsonb_build_object('reuse',false,'coin_cents',r.amount_ac_cents);
end $function$
;
create or replace function public.acsa_mixed_checkout_start(p_actor uuid,p_charge uuid,p_credit bigint,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.acsa_tariff_contracts%rowtype; r jsonb; existing record;
begin
 if p_actor is null or p_charge is null or p_credit is null or p_credit<=0 or p_key is null then raise exception 'invalid_request';end if;
 if not exists(select 1 from acsa_internal.acsa_mixed_checkout_control where id=1 and enabled for share) then raise exception 'mixed_disabled';end if;
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges d on d.contract_id=t.id where d.id=p_charge and t.user_id=p_actor;
 if not found then raise exception 'forbidden';end if;
 perform 1 from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 perform 1 from public.acsa_tariff_charges where id=p_charge for update;
 select m.reservation_id,m.coin_cents into existing from acsa_internal.acsa_mixed_orders m join public.acsa_tariff_orders o on o.id=m.order_id where o.charge_id=p_charge;
 if found then
  if existing.coin_cents<>p_credit then raise exception 'mixed_order_review';end if;
  return acsa_internal.acsa_begin_mixed_order(p_actor,existing.reservation_id);
 end if;
 r:=acsa_internal.acsa_reserve_mixed_credit(p_actor,p_charge,p_credit,p_key);
 return acsa_internal.acsa_begin_mixed_order(p_actor,(r->>'reservation_id')::uuid);
end $$;
revoke all on function public.acsa_mixed_checkout_start(uuid,uuid,bigint,uuid) from public,anon,authenticated;
grant execute on function public.acsa_mixed_checkout_start(uuid,uuid,bigint,uuid) to service_role;
create or replace function public.acsa_tariff_dispatch_settlement(p_order uuid,p_payment text,p_status text,p_amount bigint,p_refund bigint,p_currency text,p_collector text,p_live boolean)
returns text language plpgsql security definer set search_path='' as $$
declare result text;
begin
 if exists(select 1 from acsa_internal.acsa_mixed_orders where order_id=p_order) then
  result:=acsa_internal.acsa_settle_mixed_order(p_order,p_payment,p_status,p_amount,p_refund,p_currency,p_collector,p_live);
  return case when result='already_refunded' then 'review_refund' else result end;
 end if;
 return public.acsa_tariff_apply_payment(p_order,p_payment,p_status,p_amount,p_currency,p_collector,p_live);
end $$;
revoke all on function public.acsa_tariff_dispatch_settlement(uuid,text,text,bigint,bigint,text,text,boolean) from public,anon,authenticated;
grant execute on function public.acsa_tariff_dispatch_settlement(uuid,text,text,bigint,bigint,text,text,boolean) to service_role;
