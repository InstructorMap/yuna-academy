// Disposable PostgreSQL ONLY. Never connect this test to a deployed database.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
assert.equal(process.env.GDA_ISOLATED_FIXTURE,"1");
const root=new URL("../../database/",import.meta.url);
const load=name=>readFileSync(new URL(name,root),"utf8");
const setup=`
create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
create table public.acsa_enrollments(user_id uuid,course_id text,status text,primary key(user_id,course_id));
create table public.acsa_courses(id text primary key,published boolean);
create table public.acsa_admins(user_id uuid);
create table public.acsa_tariff_plans(course_id text primary key,registration_cents bigint,installment_cents bigint,installment_count int,gda_cents bigint,pricing_status text);
create table public.acsa_benefit_requests(user_id uuid,course_id text,status text);
create table public.acsa_orders(user_id uuid,course_id text,status text);
create table public.acsa_payment_events(payment_id text primary key);
`;
const panel=load("acsa-partners-panel-v2.sql");
const end=panel.indexOf("-- Server-only RPCs;");assert.ok(end>0);
const checks=`
do $test$
declare admin uuid:='11111111-1111-4111-8111-111111111111';student uuid:='22222222-2222-4222-8222-222222222222';affiliate uuid:='33333333-3333-4333-8333-333333333333';partner uuid;cid uuid;charge uuid;oid uuid;v uuid;commission uuid;r jsonb;verification2 uuid;own_contract uuid;own_charge uuid;reservation uuid;reservation_key uuid:=gen_random_uuid();
begin
 if has_function_privilege('service_role','acsa_partner_private.book_pending_verified_commission(uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','public.acsa_payhub_record_verification_v2(uuid,uuid,uuid,text,text,timestamptz,text,bigint,bigint,text,boolean)','EXECUTE') then raise exception 'permission guard';end if;
 begin perform acsa_partner_private.book_pending_verified_commission(admin,gen_random_uuid());raise exception 'unexpected';exception when others then if sqlerrm<>'pilot_disabled' then raise;end if;end;
 if has_function_privilege('service_role','acsa_partner_private.commission_lifecycle(uuid,uuid,uuid,text)','EXECUTE') then raise exception 'lifecycle permission';end if;
 begin perform acsa_partner_private.commission_lifecycle(admin,gen_random_uuid(),gen_random_uuid(),'release');raise exception 'unexpected';exception when others then if sqlerrm<>'pilot_disabled' then raise;end if;end;
 -- This CHECK is removed ONLY in the disposable fixture to test the gated function.
 alter table public.acsa_partner_program drop constraint acsa_partner_program_operations_enabled_check;
 update public.acsa_partner_program set operations_enabled=true where id=1;
 insert into auth.users values(admin),(student),(affiliate);
 insert into public.acsa_admins values(admin);
 insert into public.acsa_courses values('paramedico',true);
 insert into public.acsa_tariff_plans values('paramedico',7500000,7500000,12,7500000,'approved');
 insert into public.acsa_enrollments values(student,'paramedico','pending');
 insert into public.acsa_partners(user_id,code,status,accepted_terms_version) values(affiliate,'FIXTUREPARTNER','approved','pilot-v1') returning id into partner;
 insert into public.acsa_partner_referrals(partner_id,student_id,course_id,tier_code,registration_bps,installment_bps) values(partner,student,'paramedico','partner',2000,500);
 cid:=public.acsa_tariff_create_contract(student,'paramedico','monthly');
 select id into charge from public.acsa_tariff_charges where contract_id=cid and sequence=0;
 r:=public.acsa_tariff_begin_order(student,charge);oid:=(r->>'id')::uuid;
 update public.acsa_tariff_orders set status='checkout',collector_id='456' where id=oid;
 if public.acsa_tariff_apply_payment(oid,'123','approved',7500000,'ARS','456',true)<>'applied' then raise exception 'fixture payment';end if;
 begin perform public.acsa_payhub_record_verification_v2(admin,oid,charge,'123','999',clock_timestamp(),'approved',7500000,0,'paid',true);raise exception 'unexpected';exception when others then if sqlerrm<>'evidence_changed' then raise;end if;end;
 begin perform public.acsa_payhub_record_verification_v2(admin,oid,charge,'123','456',clock_timestamp()-interval '10 minutes','approved',7500000,0,'paid',true);raise exception 'unexpected';exception when others then if sqlerrm<>'stale_provider_evidence' then raise;end if;end;
 v:=public.acsa_payhub_record_verification(admin,oid,'approved',7500000,0,'paid',true);
 begin perform acsa_partner_private.book_pending_verified_commission(admin,v);raise exception 'unexpected';exception when others then if sqlerrm<>'verification_ineligible' then raise;end if;end;
 v:=public.acsa_payhub_record_verification_v2(admin,oid,charge,'123','456',clock_timestamp(),'approved',7500000,0,'paid',true);
 begin perform acsa_partner_private.book_pending_verified_commission(student,v);raise exception 'unexpected';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 update public.acsa_partners set status='suspended' where id=partner;
 begin perform acsa_partner_private.book_pending_verified_commission(admin,v);raise exception 'unexpected';exception when others then if sqlerrm<>'partner_ineligible' then raise;end if;end;
 update public.acsa_partners set status='approved' where id=partner;
 commission:=acsa_partner_private.book_pending_verified_commission(admin,v);
 if commission is distinct from acsa_partner_private.book_pending_verified_commission(admin,v) then raise exception 'duplicate commission';end if;
 if (select count(*) from public.acsa_partner_commissions)<>1 or (select commission_cents from public.acsa_partner_commissions where id=commission)<>1500000 or (select state from public.acsa_partner_commissions where id=commission)<>'pending' or (select available_after from public.acsa_partner_commissions where id=commission)<>(select paid_at+interval '15 days' from public.acsa_tariff_charges where id=charge) then raise exception 'commission math or hold';end if;
 if (select count(*) from public.acsa_partner_ledger)<>1 or (select amount from public.acsa_partner_ledger where operation_id=commission)<>1500000 or (select bucket from public.acsa_partner_ledger where operation_id=commission)<>'pending' then raise exception 'ledger atomicity';end if;
 begin perform acsa_partner_private.commission_lifecycle(admin,commission,v,'release');raise exception 'unexpected';exception when others then if sqlerrm<>'not_releasable' then raise;end if;end;
 -- Fixture-only elapsed time: do not change production retention or dates.
 update public.acsa_partner_commissions set available_after=clock_timestamp()-interval '1 second' where id=commission;
 if (acsa_partner_private.commission_lifecycle(admin,commission,v,'release')->>'state')<>'released' then raise exception 'release';end if;
 if (acsa_partner_private.commission_lifecycle(admin,commission,v,'release')->>'replayed')::boolean is distinct from true then raise exception 'release duplicate';end if;
 if (select coalesce(sum(amount),0) from public.acsa_partner_ledger where partner_id=partner and bucket='available')<>1500000 then raise exception 'available';end if;
 begin perform acsa_partner_private.wallet_request(affiliate,'convert',1000000,gen_random_uuid());raise exception 'unexpected';exception when others then if sqlerrm<>'promo_budget_unavailable' then raise;end if;end;
 -- Fixture-only budget, not a real reserve or money.
 update public.acsa_partner_promo_budget set approved_cents=200000 where id=1;
 if (acsa_partner_private.wallet_request(affiliate,'convert',1000000,gen_random_uuid())->>'credit_ac_cents')::bigint<>1200000 then raise exception 'conversion';end if;
 if (select issued_cents from public.acsa_partner_promo_budget where id=1)<>200000 or (select count(*) from public.acsa_partner_coin_lots where partner_id=partner)<>2 or (select issued_ac_cents from public.acsa_partner_coin_lots where partner_id=partner and lot_kind='promo')<>200000 then raise exception 'budget or lot split';end if;
 begin perform acsa_partner_private.wallet_request(affiliate,'convert',1000,gen_random_uuid());raise exception 'unexpected';exception when others then if sqlerrm<>'promo_budget_unavailable' then raise;end if;end;
 insert into public.acsa_enrollments values(affiliate,'paramedico','pending');
 own_contract:=public.acsa_tariff_create_contract(affiliate,'paramedico','monthly');
 select id into own_charge from public.acsa_tariff_charges where contract_id=own_contract and sequence=1;
 begin perform acsa_partner_private.reserve_coin_redemption(affiliate,charge,1,gen_random_uuid());raise exception 'unexpected';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 begin perform acsa_partner_private.reserve_coin_redemption(affiliate,own_charge,1500001,gen_random_uuid());raise exception 'unexpected';exception when others then if sqlerrm<>'redemption_limit' then raise;end if;end;
 r:=acsa_partner_private.reserve_coin_redemption(affiliate,own_charge,1000000,reservation_key);reservation:=(r->>'reservation_id')::uuid;
 if (r->>'cash_due_preview_cents')::bigint<>6500000 or (r->>'executable')::boolean is distinct from false or (acsa_partner_private.reserve_coin_redemption(affiliate,own_charge,1000000,reservation_key)->>'reservation_id')::uuid<>reservation then raise exception 'reservation';end if;
 begin perform acsa_partner_private.reserve_coin_redemption(affiliate,own_charge,100000,gen_random_uuid());raise exception 'unexpected';exception when others then if sqlerrm<>'reservation_exists' then raise;end if;end;
 if (select amount_cents from public.acsa_tariff_charges where id=own_charge)<>7500000 or (select sum(remaining_ac_cents) from public.acsa_partner_coin_lots where partner_id=partner)<>1200000 then raise exception 'premature consumption';end if;
 begin perform public.acsa_tariff_begin_order(affiliate,own_charge);raise exception 'unexpected';exception when others then if sqlerrm<>'coin_reservation_requires_review' then raise;end if;end;
 if exists(select 1 from public.acsa_tariff_orders where charge_id=own_charge) then raise exception 'parallel gross order';end if;
 if acsa_partner_private.cancel_coin_reservation(affiliate,reservation)<>'cancelled' then raise exception 'reservation cancel';end if;

 if (select sum(remaining_ac_cents) from public.acsa_partner_coin_lots where partner_id=partner)<>1200000 then raise exception 'coin lot';end if;
 verification2:=public.acsa_payhub_record_verification_v2(admin,oid,charge,'123','456',clock_timestamp(),'partial_refund',7500000,100,'paid',false);
 if (acsa_partner_private.commission_lifecycle(admin,commission,verification2,'reverse')->>'state')<>'review' then raise exception 'partial review';end if;
 begin perform acsa_partner_private.wallet_request(affiliate,'convert',1,gen_random_uuid());raise exception 'unexpected';exception when others then if sqlerrm<>'financial_review_required' then raise;end if;end;

 begin perform acsa_partner_private.book_pending_verified_commission(admin,v);raise exception 'unexpected';exception when others then if sqlerrm<>'newer_verification_exists' then raise;end if;end;
 begin perform acsa_partner_private.book_pending_verified_commission(admin,verification2);raise exception 'unexpected';exception when others then if sqlerrm<>'verification_ineligible' then raise;end if;end;
 if public.acsa_tariff_apply_payment(oid,'123','refunded',7500000,'ARS','456',true)<>'review_refund' then raise exception 'fixture refund';end if;
 begin perform acsa_partner_private.book_pending_verified_commission(admin,v);raise exception 'unexpected';exception when others then if sqlerrm<>'payment_ineligible' then raise;end if;end;
 verification2:=public.acsa_payhub_record_verification_v2(admin,oid,charge,'123','456',clock_timestamp(),'refunded',7500000,7500000,'review',false);
 if (acsa_partner_private.commission_lifecycle(admin,commission,verification2,'reverse')->>'shortfall_cents')::bigint<>1000000 then raise exception 'shortfall';end if;
 if (acsa_partner_private.commission_lifecycle(admin,commission,verification2,'reverse')->>'replayed')::boolean is distinct from true then raise exception 'reverse duplicate';end if;
 if (select outstanding_cents from public.acsa_partner_recovery_cases where commission_id=commission)<>1000000 or (select state from public.acsa_partner_commissions where id=commission)<>'reversed' then raise exception 'recovery';end if;
 if (select coalesce(sum(amount),0) from public.acsa_partner_ledger where partner_id=partner and bucket='available')<>0 or (select coalesce(sum(amount),0) from public.acsa_partner_ledger where partner_id=partner and bucket='coins')<>1200000 or (select count(*) from public.acsa_partner_ledger)<>6 then raise exception 'reversal ledger';end if;
 -- Expire two lots in this disposable database only.
 update public.acsa_partner_coin_lots set expires_at=clock_timestamp()-interval '1 second' where partner_id=partner;
 if acsa_partner_private.expire_coin_lots(admin,partner)<>1200000 or acsa_partner_private.expire_coin_lots(admin,partner)<>0 then raise exception 'expiration idempotency';end if;
 if (select coalesce(sum(amount),0) from public.acsa_partner_ledger where partner_id=partner and bucket='coins')<>0 or (select sum(remaining_ac_cents) from public.acsa_partner_coin_lots where partner_id=partner)<>0 or (select issued_cents from public.acsa_partner_promo_budget where id=1)<>200000 then raise exception 'expiry ledger or budget';end if;
 update public.acsa_partner_program set operations_enabled=false where id=1;
 alter table public.acsa_partner_program add constraint acsa_partner_program_operations_enabled_check check(not operations_enabled);
end $test$;
`;
const result=spawnSync("psql",["-X","--no-password","--host=127.0.0.1","--port=5432","--username=postgres","--dbname=acsa_gda_fixture","--set=ON_ERROR_STOP=1"],{input:[setup,load("acsa-tariff-contracts-v1.sql"),load("acsa-partners-foundation-v1.sql"),panel.slice(0,end)+"commit;",load("acsa-partners-wallet-v3.sql"),load("acsa-partners-wallet-requests-v3.sql"),load("acsa-payhub-order-evidence-v1.sql"),load("acsa-payhub-verification-log-v1.sql"),load("acsa-payhub-bound-commission-v1.sql"),load("acsa-partners-commission-lifecycle-v1.sql"),load("acsa-partners-coins-lifecycle-v1.sql"),load("acsa-payhub-coin-checkout-exclusion-v1.sql"),checks].join("\n"),encoding:"utf8",env:{...process.env,PGPASSWORD:"fixture-only-no-production"},timeout:30000});
if(result.status!==0){console.error(result.stdout,result.stderr);throw Error("Partner commission isolated regression failed")}
console.log("Actual PostgreSQL commission transaction: permission gate, bound proof, stale/legacy proof, partner approval, pending math, hold, idempotency, release, conversion, partial review, refund recovery, budget, separated lots, reservation, expiry and idempotency passed");
