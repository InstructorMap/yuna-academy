-- Read-only economic readiness; does not reserve, consume or issue credits.
create or replace function public.acsa_my_coin_preview()
returns jsonb language sql stable security definer set search_path='' as $$
with partner as (select id from public.acsa_partners where user_id=auth.uid() and status='approved' and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)),
cfg as (select max_redemption_bps,operations_enabled from public.acsa_partner_program where id=1),
balance as (select coalesce(sum(greatest(l.remaining_ac_cents-coalesce((select sum(a.amount_ac_cents) from public.acsa_partner_coin_allocations a join public.acsa_partner_coin_reservations r on r.id=a.reservation_id where a.lot_id=l.id and r.state='reserved' and r.expires_at>now()),0),0)),0) as available from public.acsa_partner_coin_lots l join partner p on p.id=l.partner_id where l.expires_at>now()+interval '15 minutes'),
eligible as (select d.id,least(b.available,floor(least(t.installment_cents,d.amount_cents)::numeric*cfg.max_redemption_bps/10000),d.amount_cents-1)::bigint as max_credit_cents,d.amount_cents from public.acsa_tariff_contracts c join public.acsa_tariff_charges d on d.contract_id=c.id join public.acsa_tariff_plans t on t.course_id=c.course_id and t.pricing_status='approved' cross join cfg cross join balance b where c.user_id=auth.uid() and exists(select 1 from partner) and d.concept='installment' and d.status='pending' and not exists(select 1 from public.acsa_tariff_orders o where o.charge_id=d.id) and not exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) and not exists(select 1 from public.acsa_partner_recovery_cases r join partner p on p.id=r.partner_id where r.resolved_at is null))
select jsonb_build_object('eligible_partner',exists(select 1 from partner),'available_ac_cents',b.available,'max_redemption_bps',cfg.max_redemption_bps,'operations_enabled',cfg.operations_enabled,'executable',false,'charges',coalesce((select jsonb_agg(to_jsonb(e)) from eligible e where max_credit_cents>0),'[]'::jsonb)) from balance b cross join cfg
$$;
revoke all on function public.acsa_my_coin_preview() from public,anon;
grant execute on function public.acsa_my_coin_preview() to authenticated;
create or replace function public.acsa_commission_readiness()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_admins where user_id=auth.uid()) then raise exception 'admin_required';end if;
 return public.acsa_partner_reconciliation_preview(auth.uid());
end $$;
revoke all on function public.acsa_commission_readiness() from public,anon;
grant execute on function public.acsa_commission_readiness() to authenticated;
