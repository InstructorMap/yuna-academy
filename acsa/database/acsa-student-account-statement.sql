-- Personal account statement; informational receipts, not fiscal invoices.
create or replace function public.acsa_my_account_statement()
returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object(
 'course_id',c.course_id,'mode',c.mode,'total_cents',c.total_cents,
 'recorded_paid_cents',coalesce(x.paid,0),'remaining_cents',coalesce(x.remaining,0),
 'review_cents',coalesce(x.review,0),'charges',coalesce(x.items,'[]'::jsonb))
 order by c.course_id),'[]'::jsonb)
from public.acsa_tariff_contracts c
cross join lateral (
 select sum(d.amount_cents) filter(where d.status='paid') paid,
 sum(d.amount_cents) filter(where d.status<>'paid') remaining,
 sum(d.amount_cents) filter(where d.status='review') review,
 jsonb_agg(jsonb_build_object('id',d.id,'concept',d.concept,'sequence',d.sequence,'amount_cents',d.amount_cents,'status',d.status,'paid_at',d.paid_at,
 'verified_mp',coalesce(v.verified,false),'payment_reference',case when v.verified then d.payment_id else null end) order by d.sequence) items
 from public.acsa_tariff_charges d
 left join lateral (select exists(select 1 from public.acsa_tariff_orders o join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=o.paid_payment_id where o.charge_id=d.id and o.status='paid' and d.status='paid' and o.paid_payment_id=d.payment_id and e.status='approved' and o.currency='ARS' and o.collector_id is not null and o.amount_cents=d.amount_cents and e.amount_cents=d.amount_cents) verified) v on true
 where d.contract_id=c.id
) x
where auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and c.user_id=auth.uid()
$$;
revoke all on function public.acsa_my_account_statement() from public,anon;
grant execute on function public.acsa_my_account_statement() to authenticated;
