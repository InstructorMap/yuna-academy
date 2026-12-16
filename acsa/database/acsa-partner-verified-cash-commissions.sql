-- Book only provider-bound cash; never generate a commission from a checkout or a credit.
create table acsa_internal.acsa_partner_finance_issues(
 id uuid primary key default gen_random_uuid(),charge_id uuid references public.acsa_tariff_charges(id),
 verification_id uuid references public.acsa_payhub_verifications(id),
 stage text not null, error_code text not null,created_at timestamptz not null default now(), resolved_at timestamptz
);
alter table acsa_internal.acsa_partner_finance_issues enable row level security;
revoke all on acsa_internal.acsa_partner_finance_issues from public,anon,authenticated;
create or replace function acsa_internal.acsa_book_cash_commission(p_charge uuid)
returns uuid language plpgsql set search_path='' as $$
declare d public.acsa_tariff_charges%rowtype;c public.acsa_tariff_contracts%rowtype;o public.acsa_tariff_orders%rowtype;r public.acsa_partner_referrals%rowtype;a public.acsa_partners%rowtype;old public.acsa_partner_commissions%rowtype;v bigint;outid uuid;hold_days integer;
begin
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 if not found or d.status<>'paid' or d.concept='gda' or d.paid_at is null or d.paid_at>clock_timestamp() then return null;end if;
 select * into c from public.acsa_tariff_contracts where id=d.contract_id;
 select * into o from public.acsa_tariff_orders where charge_id=d.id and status='paid' and paid_payment_id=d.payment_id;
 if not found or o.currency<>'ARS' or o.collector_id is null or not exists(select 1 from public.acsa_tariff_payment_events e where e.order_id=o.id and e.payment_id=d.payment_id and e.status='approved' and e.amount_cents=o.amount_cents) then return null;end if;
 if d.amount_cents<>o.amount_cents and not exists(select 1 from acsa_internal.acsa_mixed_orders m where m.order_id=o.id and m.state='paid' and m.payment_id=d.payment_id and m.gross_cents=d.amount_cents and m.cash_cents=o.amount_cents) then return null;end if;
 select * into r from public.acsa_partner_referrals where student_id=c.user_id and course_id=c.course_id;
 if not found or r.created_at>c.created_at or r.created_at>d.paid_at then return null;end if;
 select * into a from public.acsa_partners where id=r.partner_id for update;
 if not found or a.status<>'approved' or a.user_id=c.user_id then return null;end if;
 v:=public.acsa_partner_commission_calc(d.concept,o.amount_cents,c.registration_cents,c.installment_cents,c.installment_count,r.registration_bps,r.installment_bps);
 if v<=0 or v>o.amount_cents then return null;end if;
 select * into old from public.acsa_partner_commissions where charge_id=d.id or payment_id=d.payment_id;
 if found then
  if old.charge_id<>d.id or old.payment_id<>d.payment_id or old.partner_id<>a.id or old.eligible_cents<>o.amount_cents or old.commission_cents<>v then raise exception 'commission_conflict';end if;
  return old.id;
 end if;
 select p.hold_days into hold_days from public.acsa_partner_program p where id=1;
 insert into public.acsa_partner_commissions(partner_id,referral_id,charge_id,payment_id,eligible_cents,commission_cents,available_after)
 values(a.id,r.id,d.id,d.payment_id,o.amount_cents,v,d.paid_at+make_interval(days=>greatest(15,hold_days))) returning id into outid;
 insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,outid,1,'ARS_CENT','pending',v,'commission');
 return outid;
end $$;
revoke all on function acsa_internal.acsa_book_cash_commission(uuid) from public,anon,authenticated;
create or replace function acsa_internal.acsa_book_commission_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='paid' and (old.status is distinct from new.status or old.payment_id is distinct from new.payment_id) then
  begin perform acsa_internal.acsa_book_cash_commission(new.id);
  exception when others then insert into acsa_internal.acsa_partner_finance_issues(charge_id,stage,error_code) values(new.id,'booking',sqlstate);end;
 end if;return new;
end $$;
revoke all on function acsa_internal.acsa_book_commission_trigger() from public,anon,authenticated;
create trigger acsa_partner_cash_commission after update of status,payment_id on public.acsa_tariff_charges for each row execute function acsa_internal.acsa_book_commission_trigger();
CREATE OR REPLACE FUNCTION public.acsa_payhub_order_evidence(p_actor uuid, p_order uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 and (o.amount_cents=d.amount_cents or exists(select 1 from acsa_internal.acsa_mixed_orders m where m.order_id=o.id and m.gross_cents=d.amount_cents and m.cash_cents=o.amount_cents and m.payment_id=o.paid_payment_id)) and e.amount_cents=o.amount_cents;
 return result;
end $function$
;
revoke all on function public.acsa_payhub_order_evidence(uuid,uuid) from public,anon,authenticated;
grant execute on function public.acsa_payhub_order_evidence(uuid,uuid) to service_role;
CREATE OR REPLACE FUNCTION acsa_internal.acsa_commission_verified_lifecycle(p_actor uuid, p_commission uuid, p_verification uuid, p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare cfg public.acsa_partner_program%rowtype; v public.acsa_payhub_verifications%rowtype; c public.acsa_partner_commissions%rowtype; a public.acsa_partners%rowtype; d public.acsa_tariff_charges%rowtype; o public.acsa_tariff_orders%rowtype; pe public.acsa_tariff_payment_events%rowtype; available bigint; pending bigint; recovered bigint; missing bigint; op uuid:=gen_random_uuid();
begin
 select * into cfg from public.acsa_partner_program where id=1 for share;
 if not found then raise exception 'config_unavailable';end if;
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 if p_action is null or p_action not in ('release','reverse') then raise exception 'invalid_action';end if;
 select * into v from public.acsa_payhub_verifications where id=p_verification;
 if not found or v.checked_by<>p_actor or v.verified_charge_id is null or v.provider_checked_at is null or v.provider_checked_at<clock_timestamp()-interval '5 minutes' or v.provider_checked_at>clock_timestamp()+interval '30 seconds' then raise exception 'verification_ineligible';end if;
 perform 1 from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=v.verified_charge_id for update of t;
 if not found then raise exception 'contract_missing';end if;
 select * into d from public.acsa_tariff_charges where id=v.verified_charge_id for update;
 select * into o from public.acsa_tariff_orders where id=v.order_id for update;
 select * into pe from public.acsa_tariff_payment_events where payment_id=v.verified_payment_id for update;
 if d.id is null or o.id is null or pe.payment_id is null or o.charge_id<>d.id or pe.order_id<>o.id or d.payment_id is distinct from v.verified_payment_id or o.paid_payment_id is distinct from v.verified_payment_id or o.collector_id is distinct from v.verified_collector_id or o.currency<>'ARS' or o.amount_cents<>v.amount_cents or pe.amount_cents<>o.amount_cents or not (d.amount_cents=o.amount_cents or exists(select 1 from acsa_internal.acsa_mixed_orders m where m.order_id=o.id and m.gross_cents=d.amount_cents and m.cash_cents=o.amount_cents and m.payment_id=v.verified_payment_id)) then raise exception 'payment_mismatch';end if;
 if v.id is distinct from (select id from public.acsa_payhub_verifications where order_id=o.id order by checked_at desc,id desc limit 1) or pe.updated_at>v.provider_checked_at then raise exception 'verification_superseded';end if;
 select * into c from public.acsa_partner_commissions where id=p_commission;
 if not found or c.charge_id<>d.id or c.payment_id<>v.verified_payment_id or c.eligible_cents<>o.amount_cents then raise exception 'commission_mismatch';end if;
 -- Same partner-row lock used by wallet requests and initial booking.
 select * into a from public.acsa_partners where id=c.partner_id for update;
 if not found then raise exception 'partner_missing';end if;
 select * into c from public.acsa_partner_commissions where id=p_commission for update;
 if p_action='release' then
  if v.classification<>'approved' or not v.eligible_for_review or v.refunded_cents<>0 or o.status<>'paid' or d.status<>'paid' or pe.status<>'approved' then raise exception 'payment_ineligible';end if;
  if c.state='released' then return jsonb_build_object('state','released','replayed',true);end if;
  if c.state<>'pending' or c.available_after>clock_timestamp() or a.status<>'approved' then raise exception 'not_releasable';end if;
  if exists(select 1 from public.acsa_partner_recovery_cases where partner_id=a.id and resolved_at is null) then raise exception 'financial_review_required';end if;
  select coalesce(sum(amount),0) into pending from public.acsa_partner_ledger where partner_id=a.id and bucket='pending' and unit='ARS_CENT';
  if pending<c.commission_cents then raise exception 'ledger_mismatch';end if;
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','pending',-c.commission_cents,'release'),(a.id,op,2,'ARS_CENT','available',c.commission_cents,'release');
  update public.acsa_partner_commissions set state='released' where id=c.id;
  return jsonb_build_object('state','released','replayed',false);
 end if;
 if v.classification='partial_refund' and v.refunded_cents>0 and v.refunded_cents<v.amount_cents then
  if c.state not in ('pending','released') then raise exception 'not_reversible';end if;
  insert into public.acsa_partner_recovery_cases(commission_id,partner_id,reason,outstanding_cents,verification_id) values(c.id,a.id,'partial_refund',0,v.id) on conflict(commission_id) do nothing;
  return jsonb_build_object('state','review','reason','partial_refund','financial_hold',true);
 end if;
 if not ((v.classification='refunded' and v.refunded_cents=v.amount_cents) or v.classification='charged_back') then raise exception 'not_refunded';end if;
 if c.state='reversed' then return jsonb_build_object('state','reversed','replayed',true);end if;
 if c.state not in ('pending','released') then raise exception 'not_reversible';end if;
 if c.state='pending' then
  select coalesce(sum(amount),0) into pending from public.acsa_partner_ledger where partner_id=a.id and bucket='pending' and unit='ARS_CENT';
  if pending<c.commission_cents then raise exception 'ledger_mismatch';end if;
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','pending',-c.commission_cents,'reversal');
  missing:=0;
 else
  select coalesce(sum(amount),0) into available from public.acsa_partner_ledger where partner_id=a.id and bucket='available' and unit='ARS_CENT';
  if available<0 then raise exception 'ledger_mismatch';end if;
  recovered:=least(available,c.commission_cents);missing:=c.commission_cents-recovered;
  if recovered>0 then insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','available',-recovered,'reversal');end if;
 end if;
 if missing>0 then
  insert into public.acsa_partner_recovery_cases(commission_id,partner_id,reason,outstanding_cents,verification_id) values(c.id,a.id,'refund_shortfall',missing,v.id)
  on conflict(commission_id) do update set reason='refund_shortfall',outstanding_cents=excluded.outstanding_cents,verification_id=excluded.verification_id,resolved_at=null;
 end if;
 update public.acsa_partner_commissions set state='reversed' where id=c.id;
 return jsonb_build_object('state','reversed','shortfall_cents',missing,'replayed',false);
end $function$
;
revoke all on function acsa_internal.acsa_commission_verified_lifecycle(uuid,uuid,uuid,text) from public,anon,authenticated;
create or replace function acsa_internal.acsa_commission_verification_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
declare c public.acsa_partner_commissions%rowtype;v uuid;action text;
begin
 begin
 if new.classification='approved' and new.eligible_for_review then
  v:=acsa_internal.acsa_book_cash_commission(new.verified_charge_id);
 end if;
 select * into c from public.acsa_partner_commissions where charge_id=new.verified_charge_id and payment_id=new.verified_payment_id;
 if not found then return new;end if;
 if new.classification='approved' and new.eligible_for_review and c.state='pending' and c.available_after<=clock_timestamp() then action:='release';
 elsif new.classification in ('refunded','charged_back','partial_refund') and c.state in ('pending','released') then action:='reverse';end if;
 if action is not null then perform acsa_internal.acsa_commission_verified_lifecycle(new.checked_by,c.id,new.id,action);end if;
 exception when others then insert into acsa_internal.acsa_partner_finance_issues(charge_id,verification_id,stage,error_code) values(new.verified_charge_id,new.id,'verification',sqlstate);end;
 return new;
end $$;
revoke all on function acsa_internal.acsa_commission_verification_trigger() from public,anon,authenticated;
create trigger acsa_partner_verified_commission after insert on public.acsa_payhub_verifications for each row execute function acsa_internal.acsa_commission_verification_trigger();
