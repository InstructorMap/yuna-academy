begin;
-- Bind a verification to the exact provider payment and collector. Legacy audit rows remain historical, never eligible for posting.
alter table public.acsa_payhub_verifications add column verified_charge_id uuid references public.acsa_tariff_charges(id), add column verified_payment_id text, add column verified_collector_id text, add column provider_checked_at timestamptz;
alter table public.acsa_payhub_verifications add constraint acsa_payhub_bound_evidence_check check(
 (verified_charge_id is null and verified_payment_id is null and verified_collector_id is null and provider_checked_at is null)
 or (verified_charge_id is not null and verified_payment_id is not null and verified_payment_id ~ '^[0-9]{1,24}$' and verified_collector_id is not null and verified_collector_id ~ '^[0-9]{1,24}$' and provider_checked_at is not null));
create function public.acsa_payhub_record_verification_v2(p_actor uuid,p_order uuid,p_charge uuid,p_payment text,p_collector text,p_provider_checked_at timestamptz,p_classification text,p_amount bigint,p_refunded bigint,p_local_status text,p_eligible boolean) returns uuid
language plpgsql security invoker set search_path='' as $$
declare e jsonb; v uuid;
begin
 if p_provider_checked_at is null or p_provider_checked_at < clock_timestamp()-interval '5 minutes' or p_provider_checked_at > clock_timestamp()+interval '30 seconds' then raise exception 'stale_provider_evidence';end if;
 e:=public.acsa_payhub_order_evidence(p_actor,p_order);
 if e is null or p_charge is null or p_payment is null or p_collector is null or p_charge is distinct from (e->>'chargeId')::uuid or p_payment is distinct from e->>'paymentId' or p_collector is distinct from e->>'collectorId' or p_amount is distinct from (e->>'amountCents')::bigint or p_local_status is distinct from e->>'localOrderStatus' then raise exception 'evidence_changed';end if;
 if p_eligible and (e->>'localChargeStatus' is distinct from 'paid' or e->>'localPaymentStatus' is distinct from 'approved') then raise exception 'evidence_changed';end if;
 insert into public.acsa_payhub_verifications(order_id,checked_by,classification,amount_cents,refunded_cents,local_status,eligible_for_review,verified_charge_id,verified_payment_id,verified_collector_id,provider_checked_at,checked_at)
 values(p_order,p_actor,p_classification,p_amount,p_refunded,p_local_status,p_eligible,p_charge,p_payment,p_collector,p_provider_checked_at,clock_timestamp()) returning id into v;
 return v;
end $$;
revoke all on function public.acsa_payhub_record_verification_v2(uuid,uuid,uuid,text,text,timestamptz,text,bigint,bigint,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.acsa_payhub_record_verification_v2(uuid,uuid,uuid,text,text,timestamptz,text,bigint,bigint,text,boolean) to service_role;

-- Dormant owner-only transaction. No API role can execute this. Production program CHECK still forbids enabling operations.
create function acsa_partner_private.book_pending_verified_commission(p_actor uuid,p_verification uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare cfg public.acsa_partner_program%rowtype; v public.acsa_payhub_verifications%rowtype; c public.acsa_tariff_contracts%rowtype; d public.acsa_tariff_charges%rowtype; o public.acsa_tariff_orders%rowtype; pe public.acsa_tariff_payment_events%rowtype; r public.acsa_partner_referrals%rowtype; a public.acsa_partners%rowtype; prior public.acsa_partner_commissions%rowtype; total bigint; result uuid;
begin
 select * into cfg from public.acsa_partner_program where id=1 for share;
 if not found or not cfg.operations_enabled then raise exception 'pilot_disabled';end if;
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 select * into v from public.acsa_payhub_verifications where id=p_verification;
 if not found or v.checked_by<>p_actor or v.classification<>'approved' or not v.eligible_for_review or v.refunded_cents<>0 or v.verified_charge_id is null or v.provider_checked_at is null or v.provider_checked_at<clock_timestamp()-interval '5 minutes' or v.provider_checked_at>clock_timestamp()+interval '30 seconds' then raise exception 'verification_ineligible';end if;
 -- Lock in the same contract -> charge -> order -> payment sequence as tariff reconciliation.
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=v.verified_charge_id for update of t;
 if not found then raise exception 'contract_missing';end if;
 select * into d from public.acsa_tariff_charges where id=v.verified_charge_id for update;
 select * into o from public.acsa_tariff_orders where id=v.order_id for update;
 select * into pe from public.acsa_tariff_payment_events where payment_id=v.verified_payment_id for update;
 if d.id is null or o.id is null or pe.payment_id is null or d.contract_id<>c.id or o.charge_id<>d.id or pe.order_id<>o.id or d.status<>'paid' or o.status<>'paid' or pe.status<>'approved' or d.payment_id is distinct from v.verified_payment_id or o.paid_payment_id is distinct from v.verified_payment_id or o.collector_id is distinct from v.verified_collector_id or o.currency<>'ARS' or c.currency<>'ARS' or d.amount_cents<>v.amount_cents or o.amount_cents<>d.amount_cents or pe.amount_cents<>d.amount_cents or d.paid_at is null or d.paid_at>clock_timestamp() or d.concept='gda' then raise exception 'payment_ineligible';end if;
 if v.id is distinct from (select id from public.acsa_payhub_verifications where order_id=o.id order by checked_at desc,id desc limit 1) then raise exception 'newer_verification_exists';end if;
 if pe.updated_at>v.provider_checked_at then raise exception 'payment_changed_after_verification';end if;
 select * into r from public.acsa_partner_referrals where student_id=c.user_id and course_id=c.course_id;
 if not found or r.created_at>c.created_at or r.created_at>d.paid_at then raise exception 'referral_ineligible';end if;
 select * into a from public.acsa_partners where id=r.partner_id for update;
 if not found or a.status<>'approved' or a.user_id=c.user_id then raise exception 'partner_ineligible';end if;
 total:=public.acsa_partner_commission_calc(d.concept,d.amount_cents,c.registration_cents,c.installment_cents,c.installment_count,r.registration_bps,r.installment_bps);
 if total<=0 or total>d.amount_cents or total>100000000000 then raise exception 'commission_ineligible';end if;
 select * into prior from public.acsa_partner_commissions where charge_id=d.id or payment_id=v.verified_payment_id;
 if found then
  if prior.charge_id<>d.id or prior.payment_id<>v.verified_payment_id or prior.partner_id<>a.id or prior.referral_id<>r.id or prior.eligible_cents<>d.amount_cents or prior.commission_cents<>total then raise exception 'commission_conflict';end if;
  return prior.id;
 end if;
 insert into public.acsa_partner_commissions(partner_id,referral_id,charge_id,payment_id,eligible_cents,commission_cents,state,available_after)
 values(a.id,r.id,d.id,v.verified_payment_id,d.amount_cents,total,'pending',d.paid_at+make_interval(days=>cfg.hold_days)) returning id into result;
 insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type)
 values(a.id,result,1,'ARS_CENT','pending',total,'commission');
 return result;
end $$;
revoke all on function acsa_partner_private.book_pending_verified_commission(uuid,uuid) from public,anon,authenticated,service_role;
do $$ begin
 if (select operations_enabled from public.acsa_partner_program where id=1) or has_function_privilege('service_role','acsa_partner_private.book_pending_verified_commission(uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','acsa_partner_private.book_pending_verified_commission(uuid,uuid)','EXECUTE') or has_table_privilege('service_role','public.acsa_partner_ledger','INSERT') or has_function_privilege('authenticated','public.acsa_payhub_record_verification_v2(uuid,uuid,uuid,text,text,timestamptz,text,bigint,bigint,text,boolean)','EXECUTE') then raise exception 'unsafe_financial_permissions';end if;
end $$;
commit;