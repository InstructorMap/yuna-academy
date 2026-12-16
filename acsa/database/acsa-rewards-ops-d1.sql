-- Operational service endpoints: explicitly approved net cash ceiling, bounded
-- reconciliation batch. No schedule or commercial release in delivery 1.
alter table acsa_internal.acsa_rewards_budgets add column if not exists approved_by uuid;

create or replace function public.acsa_rewards_approve_budget(p_actor uuid,p_net bigint,p_approved bigint,p_note text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m date:=(date_trunc('month',now() at time zone 'America/Argentina/Buenos_Aires'))::date;
 s acsa_internal.acsa_rewards_settings%rowtype; b acsa_internal.acsa_rewards_budgets%rowtype; gross bigint; ceiling bigint;
begin
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 if p_net is null or p_net<0 or p_approved is null or p_approved<0 or p_note is null or length(trim(p_note)) not between 1 and 500 then raise exception 'invalid_budget';end if;
 select * into s from acsa_internal.acsa_rewards_settings where id=1 for share;
 select coalesce(sum(o.amount_cents),0)::bigint into gross
 from public.acsa_tariff_orders o join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=o.paid_payment_id
 where o.status='paid' and e.status='approved' and e.amount_cents=o.amount_cents
 and (o.paid_at at time zone 'America/Argentina/Buenos_Aires')::date>=m and (o.paid_at at time zone 'America/Argentina/Buenos_Aires')::date<(m+interval '1 month')::date;
 if p_net>gross then raise exception 'net_exceeds_verified_cash';end if;
 ceiling:=acsa_internal.acsa_rewards_budget_limit(p_net,p_approved,s.issuance_bps);
 if p_approved>ceiling then raise exception 'budget_exceeds_limit';end if;
 insert into acsa_internal.acsa_rewards_budgets(month_start,net_collected_cents,approved_cents,note,approved_by) values(m,p_net,p_approved,trim(p_note),p_actor)
 on conflict(month_start) do update set net_collected_cents=excluded.net_collected_cents,approved_cents=excluded.approved_cents,note=excluded.note,approved_at=now(),approved_by=excluded.approved_by
 where acsa_rewards_budgets.issued_cents<=excluded.approved_cents returning * into b;
 if not found then raise exception 'cannot_reduce_below_committed';end if;
 return jsonb_build_object('month_start',b.month_start,'net_collected_cents',b.net_collected_cents,'approved_cents',b.approved_cents,'issued_cents',b.issued_cents,'rate_bps',s.issuance_bps,'available_cents',b.approved_cents-b.issued_cents);
end $$;

create or replace function public.acsa_rewards_reconcile_batch(p_limit integer default 30)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s acsa_internal.acsa_rewards_settings%rowtype; x record; outcome text; results jsonb:='{}'::jsonb; n integer:=0; lim integer:=least(greatest(coalesce(p_limit,30),1),100);
begin
 select * into s from acsa_internal.acsa_rewards_settings where id=1;
 for x in
 select o.id from public.acsa_tariff_orders o
 join public.acsa_tariff_charges d on d.id=o.charge_id join public.acsa_tariff_contracts c on c.id=d.contract_id
 left join acsa_internal.acsa_rewards_lots l on l.source_order=o.id
 left join acsa_internal.acsa_rewards_referrals r on r.referred_id=c.user_id and r.course_id=c.course_id
 where
 (l.id is not null and l.revoked_at is null and
 (o.status<>'paid' or exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and (v.classification in ('refunded','charged_back') or (v.classification='partial_refund' and v.refunded_cents>0)))))
 or 
 (s.issuance_enabled and l.id is null and r.referred_id is not null and o.status='paid' and d.status='paid'
 and c.created_at>=r.created_at and c.created_at<=r.created_at+interval '30 days'
 and ((c.mode='monthly' and (d.concept='registration' or (d.concept='installment' and d.sequence in (1,2)))) or (c.mode='full' and d.concept='full'))
 and exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and v.verified_payment_id=o.paid_payment_id and v.classification='approved' and v.refunded_cents=0)
 and not exists(select 1 from public.acsa_partner_referrals pr where pr.student_id=c.user_id and pr.course_id=c.course_id))
 order by case when l.id is not null then 0 else 1 end,o.created_at,o.id limit lim
 loop
  begin
   outcome:=public.acsa_rewards_reconcile_order(x.id);
  exception when others then
   outcome:=case when sqlerrm in ('rewards_budget_exhausted','budget_not_approved','rewards_issuance_disabled') then sqlerrm else 'review_required' end;
  end;
  n:=n+1;
  results:=jsonb_set(results,array[outcome],to_jsonb(coalesce((results->>outcome)::integer,0)+1),true);
 end loop;
 return jsonb_build_object('processed',n,'issuance_enabled',s.issuance_enabled,'outcomes',results);
end $$;
revoke all on function public.acsa_rewards_approve_budget(uuid,bigint,bigint,text),public.acsa_rewards_reconcile_batch(integer) from public,anon,authenticated;
grant execute on function public.acsa_rewards_approve_budget(uuid,bigint,bigint,text),public.acsa_rewards_reconcile_batch(integer) to service_role;
