-- Scoped wallet controls; do not modify global payout execution lock or promotional budget.
create table acsa_internal.acsa_partner_wallet_control(id smallint primary key check(id=1),conversion_enabled boolean not null default true,request_enabled boolean not null default true);
insert into acsa_internal.acsa_partner_wallet_control(id) values(1);
alter table acsa_internal.acsa_partner_wallet_control enable row level security;
revoke all on acsa_internal.acsa_partner_wallet_control from public,anon,authenticated;
create or replace function acsa_internal.acsa_partner_wallet_blocked(p_partner uuid)
returns boolean language sql stable set search_path='' as $$
select exists(select 1 from public.acsa_partner_recovery_cases where partner_id=p_partner and resolved_at is null)
or exists(select 1 from public.acsa_partner_commissions c join public.acsa_tariff_charges d on d.id=c.charge_id left join public.acsa_tariff_orders o on o.charge_id=d.id and o.paid_payment_id=c.payment_id left join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=c.payment_id where c.partner_id=p_partner and c.state in ('pending','released','review') and (c.state='review' or d.status is distinct from 'paid' or o.status is distinct from 'paid' or e.status is distinct from 'approved'))
or exists(select 1 from acsa_internal.acsa_partner_finance_issues i join public.acsa_tariff_charges d on d.id=i.charge_id join public.acsa_tariff_contracts t on t.id=d.contract_id join public.acsa_partner_referrals r on r.student_id=t.user_id and r.course_id=t.course_id where r.partner_id=p_partner and i.resolved_at is null)
$$;
revoke all on function acsa_internal.acsa_partner_wallet_blocked(uuid) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION acsa_internal.acsa_scoped_wallet_request(p_actor uuid, p_kind text, p_amount bigint, p_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.acsa_partners%rowtype;cfg public.acsa_partner_program%rowtype;old public.acsa_partner_wallet_operations%rowtype;op uuid:=gen_random_uuid();available bigint;credit bigint;answer jsonb;pid uuid;bonus bigint;budget public.acsa_partner_promo_budget%rowtype;
begin
 if p_actor is null or p_key is null or p_kind is null or p_kind not in ('convert','payout') or p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_request';end if;
 select * into cfg from public.acsa_partner_program where id=1 for share;
 if not found or not exists(select 1 from acsa_internal.acsa_partner_wallet_control where id=1 and (case when p_kind='convert' then conversion_enabled else request_enabled end) for share) then raise exception 'pilot_disabled';end if;
 select * into a from public.acsa_partners where user_id=p_actor for update;
 if not found or a.status<>'approved' then raise exception 'forbidden';end if;
 select * into old from public.acsa_partner_wallet_operations where partner_id=a.id and request_key=p_key;
 if found then
  if old.kind<>p_kind or old.amount_cents<>p_amount then raise exception 'idempotency_conflict';end if;
  return old.result;
 end if;
 if exists(select 1 from public.acsa_partner_recovery_cases where partner_id=a.id and resolved_at is null) then raise exception 'financial_review_required';end if;
 if acsa_internal.acsa_partner_wallet_blocked(a.id) then raise exception 'financial_review_required';end if;
 select coalesce(sum(amount),0) into available from public.acsa_partner_ledger where partner_id=a.id and unit='ARS_CENT' and bucket='available';
 if available<p_amount then raise exception 'insufficient_balance';end if;
 if p_kind='payout' then
  if p_amount<cfg.minimum_payout_cents then raise exception 'minimum_payout';end if;
  insert into public.acsa_partner_payouts(partner_id,request_key,amount_cents) values(a.id,p_key,p_amount) returning id into pid;
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','available',-p_amount,'payout_reserve'),(a.id,op,2,'ARS_CENT','reserved',p_amount,'payout_reserve');
  answer:=jsonb_build_object('state','requested','payout_id',pid,'amount_cents',p_amount,'operation_id',op);
 else
  credit:=p_amount+floor(p_amount::numeric*cfg.conversion_bonus_bps/10000)::bigint;
  if credit>100000000000 then raise exception 'invalid_credit';end if;
  bonus:=credit-p_amount;
  select * into budget from public.acsa_partner_promo_budget where id=1 for update;
  if not found or budget.issued_cents+bonus>budget.approved_cents then raise exception 'promo_budget_unavailable';end if;
  update public.acsa_partner_promo_budget set issued_cents=issued_cents+bonus where id=1;
  insert into public.acsa_partner_coin_lots(partner_id,operation_id,issued_ac_cents,remaining_ac_cents,expires_at,lot_kind) values(a.id,op,p_amount,p_amount,clock_timestamp()+make_interval(months=>cfg.coin_valid_months),'principal');
  if bonus>0 then insert into public.acsa_partner_coin_lots(partner_id,operation_id,issued_ac_cents,remaining_ac_cents,expires_at,lot_kind) values(a.id,op,bonus,bonus,clock_timestamp()+make_interval(months=>cfg.coin_valid_months),'promo');end if;
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','available',-p_amount,'convert'),(a.id,op,2,'AC_CENT','coins',credit,'convert');
  answer:=jsonb_build_object('state','converted','amount_cents',p_amount,'credit_ac_cents',credit,'operation_id',op);
 end if;
 insert into public.acsa_partner_wallet_operations(id,partner_id,request_key,kind,amount_cents,result) values(op,a.id,p_key,p_kind,p_amount,answer);
 return answer;
end $function$
;
revoke all on function acsa_internal.acsa_scoped_wallet_request(uuid,text,bigint,uuid) from public,anon,authenticated;
create or replace function public.acsa_partner_wallet_request(p_actor uuid,p_kind text,p_amount bigint,p_key uuid)
returns jsonb language sql security definer set search_path='' as $$select acsa_internal.acsa_scoped_wallet_request(p_actor,p_kind,p_amount,p_key)$$;
revoke all on function public.acsa_partner_wallet_request(uuid,text,bigint,uuid) from public,anon,authenticated;
grant execute on function public.acsa_partner_wallet_request(uuid,text,bigint,uuid) to service_role;
CREATE OR REPLACE FUNCTION public.acsa_partner_wallet_quote(p_actor uuid, p_kind text, p_amount bigint, p_course text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.acsa_partners%rowtype;cfg public.acsa_partner_program%rowtype;bal bigint; credits bigint; ar public.acsa_tariff_plans%rowtype; eligible bigint; cap bigint; available_coins bigint;
begin
 select * into a from public.acsa_partners where user_id=p_actor;
 if not found then raise exception 'forbidden';end if;
 select * into cfg from public.acsa_partner_program where id=1;
 if p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_amount';end if;
 select coalesce(sum(amount),0) into bal from public.acsa_partner_ledger where partner_id=a.id and bucket='available';
 if p_kind='convert' then
  credits:=p_amount+floor(p_amount::numeric*cfg.conversion_bonus_bps/10000)::bigint;
  return jsonb_build_object('kind',p_kind,'amount_cents',p_amount,'credit_ac_cents',credits,'balance_cents',bal,'sufficient',bal>=p_amount,'executable',a.status='approved' and bal>=p_amount and not acsa_internal.acsa_partner_wallet_blocked(a.id) and exists(select 1 from acsa_internal.acsa_partner_wallet_control where id=1 and conversion_enabled) and exists(select 1 from public.acsa_partner_promo_budget where id=1 and issued_cents+credits-p_amount<=approved_cents),'reason','subject_to_budget_and_balance');
 elsif p_kind='payout' then
  return jsonb_build_object('kind',p_kind,'amount_cents',p_amount,'minimum_cents',cfg.minimum_payout_cents,'meets_minimum',p_amount>=cfg.minimum_payout_cents,'sufficient',bal>=p_amount,'executable',a.status='approved' and bal>=p_amount and p_amount>=cfg.minimum_payout_cents and not acsa_internal.acsa_partner_wallet_blocked(a.id) and exists(select 1 from acsa_internal.acsa_partner_wallet_control where id=1 and request_enabled),'reason','request_only_no_transfer');
 elsif p_kind='redeem' then
  select * into ar from public.acsa_tariff_plans where course_id=p_course and pricing_status='approved';
  if not found then raise exception 'price_unavailable';end if;
  -- Illustrative cap on a list-price installment only; actual discounts and contract eligibility checked in future checkout.
  eligible:=ar.installment_cents;
  cap:=floor(eligible::numeric*cfg.max_redemption_bps/10000)::bigint;
  select coalesce(sum(remaining_ac_cents),0) into available_coins from public.acsa_partner_coin_lots where partner_id=a.id and expires_at>now();
  return jsonb_build_object('kind',p_kind,'course',p_course,'list_installment_cents',eligible,'cap_ac_cents',cap,'requested_ac_cents',p_amount,'available_ac_cents',available_coins,'within_cap',p_amount<=cap,'sufficient',available_coins>=p_amount,'executable',false,'reason','pilot_disabled');
 else raise exception 'invalid_kind';end if;
end $function$
;
revoke all on function public.acsa_partner_wallet_quote(uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function public.acsa_partner_wallet_quote(uuid,text,bigint,text) to service_role;
create or replace function public.acsa_partner_release_status()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_admins where user_id=auth.uid()) then raise exception 'admin_required';end if;
 return jsonb_build_object('pending_commissions',(select count(*) from public.acsa_partner_commissions where state='pending'),
 'mature_pending',(select count(*) from public.acsa_partner_commissions where state='pending' and available_after<=now()),
 'released_commissions',(select count(*) from public.acsa_partner_commissions where state='released'),
 'reversed_commissions',(select count(*) from public.acsa_partner_commissions where state='reversed'),
 'finance_issues',(select count(*) from acsa_internal.acsa_partner_finance_issues where resolved_at is null),
 'promo_available_cents',(select approved_cents-issued_cents from public.acsa_partner_promo_budget where id=1),
 'payout_requests',(select count(*) from public.acsa_partner_payouts where status='requested'),
 'global_transfer_enabled',false,
 'conversion_enabled',(select conversion_enabled from acsa_internal.acsa_partner_wallet_control),
 'request_enabled',(select request_enabled from acsa_internal.acsa_partner_wallet_control));
end $$;
revoke all on function public.acsa_partner_release_status() from public,anon;
grant execute on function public.acsa_partner_release_status() to authenticated;
