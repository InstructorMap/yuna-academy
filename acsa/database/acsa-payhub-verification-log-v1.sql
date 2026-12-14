begin;
-- Append-only administrative review trail. Never updates orders, obligations or wallets.
create table public.acsa_payhub_verifications(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.acsa_tariff_orders(id),
 checked_by uuid not null references auth.users(id),
 provider text not null default 'asari-payhub' check(provider='asari-payhub'),
 classification text not null check(classification in ('approved','partial_refund','refunded','charged_back','review')),
 amount_cents bigint not null check(amount_cents>0),
 refunded_cents bigint not null check(refunded_cents>=0 and refunded_cents<=amount_cents),
 local_status text not null check(local_status in ('paid','review')),
 eligible_for_review boolean not null,
 checked_at timestamptz not null default now(),
 check(not eligible_for_review or (classification='approved' and refunded_cents=0 and local_status='paid'))
);
create index acsa_payhub_verifications_order_idx on public.acsa_payhub_verifications(order_id,checked_at desc);
alter table public.acsa_payhub_verifications enable row level security;
revoke all on public.acsa_payhub_verifications from public,anon,authenticated,service_role;
grant select,insert on public.acsa_payhub_verifications to service_role;
create function public.acsa_payhub_record_verification(p_actor uuid,p_order uuid,p_classification text,p_amount bigint,p_refunded bigint,p_local_status text,p_eligible boolean) returns uuid
language plpgsql security invoker set search_path='' as $$
declare e jsonb; v uuid;
begin
 e:=public.acsa_payhub_order_evidence(p_actor,p_order);
 if e is null or p_amount is distinct from (e->>'amountCents')::bigint or p_local_status is distinct from e->>'localOrderStatus' then raise exception 'evidence_changed';end if;
 if p_eligible and (e->>'localChargeStatus' is distinct from 'paid' or e->>'localPaymentStatus' is distinct from 'approved') then raise exception 'evidence_changed';end if;
 insert into public.acsa_payhub_verifications(order_id,checked_by,classification,amount_cents,refunded_cents,local_status,eligible_for_review)
 values(p_order,p_actor,p_classification,p_amount,p_refunded,p_local_status,p_eligible) returning id into v;
 return v;
end $$;
revoke all on function public.acsa_payhub_record_verification(uuid,uuid,text,bigint,bigint,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.acsa_payhub_record_verification(uuid,uuid,text,bigint,bigint,text,boolean) to service_role;
do $$ begin if has_table_privilege('authenticated','public.acsa_payhub_verifications','SELECT') or has_table_privilege('service_role','public.acsa_payhub_verifications','UPDATE') or has_table_privilege('service_role','public.acsa_payhub_verifications','DELETE') or has_function_privilege('authenticated','public.acsa_payhub_record_verification(uuid,uuid,text,bigint,bigint,text,boolean)','EXECUTE') then raise exception 'unsafe_verification_permissions';end if;end $$;
commit;