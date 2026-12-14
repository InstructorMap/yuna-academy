begin;
-- Exact administrative evidence lookup; no financial mutation or public execution.
create function public.acsa_payhub_order_evidence(p_actor uuid,p_order uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if p_actor is null or p_order is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 select jsonb_build_object('orderId',o.id,'chargeId',d.id,'paymentId',o.paid_payment_id,'currency',o.currency,'collectorId',o.collector_id,'amountCents',o.amount_cents,'localOrderStatus',o.status,'localChargeStatus',d.status,'localPaymentStatus',e.status)
 into result from public.acsa_tariff_orders o
 join public.acsa_tariff_charges d on d.id=o.charge_id
 join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=o.paid_payment_id
 where o.id=p_order and o.status in ('paid','review') and d.status in ('paid','review')
 and o.paid_payment_id=d.payment_id and o.paid_payment_id ~ '^[0-9]{1,24}$'
 and o.collector_id ~ '^[0-9]{1,24}$' and o.currency='ARS'
 and o.amount_cents=d.amount_cents and e.amount_cents=o.amount_cents;
 return result;
end $$;
revoke all on function public.acsa_payhub_order_evidence(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.acsa_payhub_order_evidence(uuid,uuid) to service_role;
do $$ begin
 if has_function_privilege('authenticated','public.acsa_payhub_order_evidence(uuid,uuid)','EXECUTE') or has_function_privilege('anon','public.acsa_payhub_order_evidence(uuid,uuid)','EXECUTE') then raise exception 'unsafe';end if;
end $$;
commit;