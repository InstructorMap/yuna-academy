-- Mixed-payment accounting invariant, shared by future checkout and settlement.
-- No payment routes, wallet balances or partner policy are changed by this migration.
create or replace function acsa_internal.acsa_mixed_payment_amounts(
 p_gross bigint,p_coins bigint,p_approved_list bigint,p_cap_bps integer,p_provider_amount bigint default null)
returns jsonb language plpgsql immutable set search_path='' as $$
declare cap bigint; cash bigint;
begin
 if p_gross is null or p_gross<=0 or p_gross>100000000000
 or p_coins is null or p_coins<=0 or p_coins>=p_gross
 or p_approved_list is null or p_approved_list<=0
 or p_cap_bps is null or p_cap_bps not between 0 and 10000 then raise exception 'mixed_invalid_amount';end if;
 cap:=floor(least(p_gross,p_approved_list)::numeric*p_cap_bps/10000)::bigint;
 if p_coins>cap then raise exception 'mixed_cap_exceeded';end if;
 cash:=p_gross-p_coins;
 if p_provider_amount is not null and p_provider_amount<>cash then raise exception 'mixed_provider_amount_mismatch';end if;
 return jsonb_build_object('gross_cents',p_gross,'coin_ac_cents',p_coins,'cash_cents',cash,'commission_base_cents',cash,'max_credit_cents',cap);
end $$;
revoke all on function acsa_internal.acsa_mixed_payment_amounts(bigint,bigint,bigint,integer,bigint) from public,anon,authenticated;

-- Server-only preflight tied to existing reservation, contracted charge and allocated lots.
-- A successful result is not permission to create a real order or spend credits.
create or replace function acsa_internal.acsa_mixed_payment_preflight(p_reservation uuid)
returns jsonb language plpgsql stable set search_path='' as $$
declare r public.acsa_partner_coin_reservations%rowtype;d public.acsa_tariff_charges%rowtype;c public.acsa_tariff_contracts%rowtype;a public.acsa_partners%rowtype;cfg public.acsa_partner_program%rowtype;list_cents bigint;allocated bigint;amounts jsonb;
begin
 select * into r from public.acsa_partner_coin_reservations where id=p_reservation;
 if not found or r.state<>'reserved' or r.expires_at<=now() then raise exception 'reservation_unavailable';end if;
 select * into d from public.acsa_tariff_charges where id=r.charge_id;
 select * into c from public.acsa_tariff_contracts where id=d.contract_id;
 select * into a from public.acsa_partners where id=r.partner_id;
 select * into cfg from public.acsa_partner_program where id=1;
 if d.id is null or c.id is null or a.id is null or cfg.id is null or a.user_id<>c.user_id or a.status<>'approved' or d.concept<>'installment' or d.status<>'pending' or d.amount_cents<>r.gross_cents then raise exception 'reservation_mismatch';end if;
 if not exists(select 1 from public.acsa_enrollments e where e.user_id=c.user_id and e.course_id=c.course_id and e.status in ('active','completed')) or exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) or exists(select 1 from public.acsa_tariff_orders o where o.charge_id=d.id) or exists(select 1 from public.acsa_partner_recovery_cases x where x.partner_id=a.id and x.resolved_at is null) then raise exception 'charge_ineligible';end if;
 select installment_cents into list_cents from public.acsa_tariff_plans where course_id=c.course_id and pricing_status='approved';
 amounts:=acsa_internal.acsa_mixed_payment_amounts(d.amount_cents,r.amount_ac_cents,list_cents,cfg.max_redemption_bps,null);
 select coalesce(sum(x.amount_ac_cents),0) into allocated from public.acsa_partner_coin_allocations x where x.reservation_id=r.id;
 if allocated<>r.amount_ac_cents or exists(select 1 from public.acsa_partner_coin_allocations x left join public.acsa_partner_coin_lots l on l.id=x.lot_id where x.reservation_id=r.id and (l.id is null or l.partner_id<>a.id or l.expires_at<=r.expires_at or l.remaining_ac_cents< (select coalesce(sum(y.amount_ac_cents),0) from public.acsa_partner_coin_allocations y join public.acsa_partner_coin_reservations z on z.id=y.reservation_id where y.lot_id=l.id and z.state='reserved' and z.expires_at>now()))) then raise exception 'allocation_mismatch';end if;
 return amounts||jsonb_build_object('reservation_id',r.id,'charge_id',d.id,'expires_at',r.expires_at,'operations_enabled',cfg.operations_enabled,'executable',false);
end $$;
revoke all on function acsa_internal.acsa_mixed_payment_preflight(uuid) from public,anon,authenticated;
