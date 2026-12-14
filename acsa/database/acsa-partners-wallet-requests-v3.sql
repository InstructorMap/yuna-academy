begin;
-- Only service role may invoke the controlled public entry point; financial tables remain read-only to API roles.
create schema if not exists acsa_partner_private;
revoke all on schema acsa_partner_private from public,anon,authenticated;
grant usage on schema acsa_partner_private to service_role;
create table public.acsa_partner_wallet_operations(
 id uuid primary key default gen_random_uuid(),
 partner_id uuid not null references public.acsa_partners(id) on delete restrict,
 request_key uuid not null,
 kind text not null check(kind in ('convert','payout')),
 amount_cents bigint not null check(amount_cents>0 and amount_cents<=100000000000),
 result jsonb not null,
 created_at timestamptz not null default now(),
 unique(partner_id,request_key)
);
alter table public.acsa_partner_wallet_operations enable row level security;
revoke all on public.acsa_partner_wallet_operations from public,anon,authenticated,service_role;
grant select on public.acsa_partner_wallet_operations to service_role;
create function acsa_partner_private.wallet_request(p_actor uuid,p_kind text,p_amount bigint,p_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.acsa_partners%rowtype;cfg public.acsa_partner_program%rowtype;old public.acsa_partner_wallet_operations%rowtype;op uuid:=gen_random_uuid();available bigint;credit bigint;answer jsonb;pid uuid;
begin
 if p_actor is null or p_key is null or p_kind is null or p_kind not in ('convert','payout') or p_amount is null or p_amount<=0 or p_amount>100000000000 then raise exception 'invalid_request';end if;
 select * into cfg from public.acsa_partner_program where id=1;
 if not found or not cfg.operations_enabled then raise exception 'pilot_disabled';end if;
 select * into a from public.acsa_partners where user_id=p_actor for update;
 if not found or a.status<>'approved' then raise exception 'forbidden';end if;
 select * into old from public.acsa_partner_wallet_operations where partner_id=a.id and request_key=p_key;
 if found then
  if old.kind<>p_kind or old.amount_cents<>p_amount then raise exception 'idempotency_conflict';end if;
  return old.result;
 end if;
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
  insert into public.acsa_partner_coin_lots(partner_id,operation_id,issued_ac_cents,remaining_ac_cents,expires_at) values(a.id,op,credit,credit,now()+make_interval(months=>cfg.coin_valid_months));
  insert into public.acsa_partner_ledger(partner_id,operation_id,line_no,unit,bucket,amount,event_type) values(a.id,op,1,'ARS_CENT','available',-p_amount,'convert'),(a.id,op,2,'AC_CENT','coins',credit,'convert');
  answer:=jsonb_build_object('state','converted','amount_cents',p_amount,'credit_ac_cents',credit,'operation_id',op);
 end if;
 insert into public.acsa_partner_wallet_operations(id,partner_id,request_key,kind,amount_cents,result) values(op,a.id,p_key,p_kind,p_amount,answer);
 return answer;
end $$;
revoke all on function acsa_partner_private.wallet_request(uuid,text,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function acsa_partner_private.wallet_request(uuid,text,bigint,uuid) to service_role;
create function public.acsa_partner_wallet_request(p_actor uuid,p_kind text,p_amount bigint,p_key uuid) returns jsonb language sql security invoker set search_path='' as $$select acsa_partner_private.wallet_request(p_actor,p_kind,p_amount,p_key)$$;
revoke all on function public.acsa_partner_wallet_request(uuid,text,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function public.acsa_partner_wallet_request(uuid,text,bigint,uuid) to service_role;
do $$ declare blocked boolean:=false; begin
 begin perform public.acsa_partner_wallet_request(gen_random_uuid(),'convert',5000000,gen_random_uuid());exception when others then if sqlerrm='pilot_disabled' then blocked:=true;else raise;end if;end;
 if not blocked or has_function_privilege('authenticated','public.acsa_partner_wallet_request(uuid,text,bigint,uuid)','EXECUTE') or has_table_privilege('service_role','public.acsa_partner_ledger','INSERT') then raise exception 'wallet guard';end if;
end $$;
commit;