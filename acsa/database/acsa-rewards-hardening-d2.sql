-- D2 hardening: only verified cash actually received and not reversed
create or replace function acsa_internal.acsa_rewards_verified_cash(p_month date)
returns bigint language sql stable set search_path='' as $$
 select coalesce(sum(o.amount_cents),0)::bigint
 from public.acsa_tariff_orders o join public.acsa_tariff_charges d on d.id=o.charge_id
 where o.status='paid' and d.status='paid' and d.payment_id=o.paid_payment_id
 and (o.paid_at at time zone 'America/Argentina/Buenos_Aires')::date>=p_month
 and (o.paid_at at time zone 'America/Argentina/Buenos_Aires')::date<(p_month+interval '1 month')::date
 and exists(select 1 from public.acsa_tariff_payment_events e where e.order_id=o.id and e.payment_id=o.paid_payment_id and e.status='approved' and e.amount_cents=o.amount_cents)
 and exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and v.verified_charge_id=d.id and v.verified_payment_id=o.paid_payment_id and v.verified_collector_id=o.collector_id and v.classification='approved' and v.refunded_cents=0 and v.amount_cents=o.amount_cents and v.local_status='paid')
 and not exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and (v.classification in ('refunded','charged_back') or (v.classification='partial_refund' and v.refunded_cents>0)))
$$;
revoke all on function acsa_internal.acsa_rewards_verified_cash(date) from public,anon,authenticated;


create or replace function acsa_internal.acsa_rewards_take_budget(p_amount bigint)
returns date language plpgsql set search_path='' as $$
declare m date:=(date_trunc('month',now() at time zone 'America/Argentina/Buenos_Aires'))::date;
 b acsa_internal.acsa_rewards_budgets%rowtype; s acsa_internal.acsa_rewards_settings%rowtype; proven bigint;
begin
 select * into s from acsa_internal.acsa_rewards_settings where id=1 for share;
 if not s.issuance_enabled or p_amount is null or p_amount<=0 then raise exception 'rewards_issuance_disabled';end if;
 select * into b from acsa_internal.acsa_rewards_budgets where month_start=m for update;
 if not found then raise exception 'budget_not_approved';end if;
 proven:=acsa_internal.acsa_rewards_verified_cash(m);
 if b.issued_cents+p_amount>acsa_internal.acsa_rewards_budget_limit(least(proven,b.net_collected_cents),b.approved_cents,s.issuance_bps) then raise exception 'rewards_budget_exhausted';end if;
 update acsa_internal.acsa_rewards_budgets set issued_cents=issued_cents+p_amount where month_start=m;
 return m;
end $$;

create or replace function public.acsa_rewards_approve_budget(p_actor uuid,p_net bigint,p_approved bigint,p_note text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m date:=(date_trunc('month',now() at time zone 'America/Argentina/Buenos_Aires'))::date;
 s acsa_internal.acsa_rewards_settings%rowtype; b acsa_internal.acsa_rewards_budgets%rowtype; gross bigint; ceiling bigint;
begin
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 if p_net is null or p_net<0 or p_approved is null or p_approved<0 or p_note is null or length(trim(p_note)) not between 1 and 500 then raise exception 'invalid_budget';end if;
 select * into s from acsa_internal.acsa_rewards_settings where id=1 for share;
 gross:=acsa_internal.acsa_rewards_verified_cash(m);
 if p_net>gross then raise exception 'net_exceeds_verified_cash';end if;
 ceiling:=acsa_internal.acsa_rewards_budget_limit(p_net,p_approved,s.issuance_bps);
 if p_approved>ceiling then raise exception 'budget_exceeds_limit';end if;
 insert into acsa_internal.acsa_rewards_budgets(month_start,net_collected_cents,approved_cents,note,approved_by) values(m,p_net,p_approved,trim(p_note),p_actor)
 on conflict(month_start) do update set net_collected_cents=excluded.net_collected_cents,approved_cents=excluded.approved_cents,note=excluded.note,approved_at=now(),approved_by=excluded.approved_by
 where acsa_rewards_budgets.issued_cents<=excluded.approved_cents returning * into b;
 if not found then raise exception 'cannot_reduce_below_committed';end if;
 return jsonb_build_object('month_start',b.month_start,'net_collected_cents',b.net_collected_cents,'approved_cents',b.approved_cents,'issued_cents',b.issued_cents,'rate_bps',s.issuance_bps,'available_cents',b.approved_cents-b.issued_cents);
end $$;

create or replace function public.acsa_rewards_metrics()
returns jsonb language sql stable security definer set search_path='' as $$
 select public.acsa_rewards_treasury()||jsonb_build_object(
 'paid_referrals',(select coalesce(sum((acsa_internal.acsa_rewards_counts(referrer_id)->>'paid')::integer),0) from (select distinct referrer_id from acsa_internal.acsa_rewards_referrals) r),
 'goal_awards',(select count(*) from acsa_internal.acsa_rewards_lots where campaign like 'goal-%' and revoked_at is null),
 'goals_enabled',(select count(*) from acsa_internal.acsa_rewards_goals where enabled),
 'coin_used_cents',(select coalesce(sum(coin_cents),0) from acsa_internal.acsa_rewards_orders where state='paid'),
 'verified_gross_cash_month_cents',acsa_internal.acsa_rewards_verified_cash(date_trunc('month',now() at time zone 'America/Argentina/Buenos_Aires')::date),
 'program_status',case when (public.acsa_rewards_treasury()->>'checkout_enabled')::boolean then 'checkout_enabled' else 'pilot_closed' end)
$$;

create or replace function public.acsa_rewards_grant_goal(p_admin uuid,p_actor uuid,p_goal text)
returns text language plpgsql security definer set search_path='' as $$
declare g acsa_internal.acsa_rewards_goals%rowtype; p jsonb; m date; basis_count integer;
begin
 if not exists(select 1 from public.acsa_admins where user_id=p_admin) then raise exception 'forbidden';end if;
 select * into g from acsa_internal.acsa_rewards_goals where code=p_goal and enabled for share;
 if not found then raise exception 'goal_disabled';end if;
 perform acsa_internal.acsa_rewards_wallet_lock(p_actor);
 if exists(select 1 from acsa_internal.acsa_rewards_recovery where owner_id=p_actor and resolved_at is null) then raise exception 'recovery_review';end if;
 p:=public.acsa_rewards_progress(p_actor);
 if not coalesce((p->>'can_share')::boolean,false) then raise exception 'ineligible';end if;
 if exists(select 1 from acsa_internal.acsa_rewards_lots where owner_id=p_actor and campaign='goal-'||g.code) then return 'already_recorded';end if;
 basis_count:=case when g.basis='paid' then (p->>'paid')::integer else (p->>'attributed')::integer end;
 if basis_count<g.threshold then raise exception 'goal_not_reached';end if;
 m:=acsa_internal.acsa_rewards_take_budget(g.coin_cents);
 insert into acsa_internal.acsa_rewards_lots(owner_id,kind,campaign,budget_month,issued_cents,remaining_cents,available_at,expires_at)
 values(p_actor,'promo','goal-'||g.code,m,g.coin_cents,g.coin_cents,now(),now()+interval '12 months');
 return 'available';
end $$;

-- Revoked referrals lower the objective level; unspent goal awards are revoked.
-- Any reservation/spend is recorded for administrator review, never charged again automatically.
create or replace function acsa_internal.acsa_rewards_reconcile_goals(p_limit integer)
returns integer language plpgsql security definer set search_path='' as $$
declare x record; l acsa_internal.acsa_rewards_lots%rowtype; c jsonb; basis_count integer; n integer:=0;
begin
 for x in select l0.id,l0.owner_id,g.basis,g.threshold,g.code from acsa_internal.acsa_rewards_lots l0
 join acsa_internal.acsa_rewards_goals g on l0.campaign='goal-'||g.code
 where l0.revoked_at is null and (acsa_internal.acsa_rewards_counts(l0.owner_id)->>g.basis)::integer<g.threshold
 order by l0.created_at,l0.id limit least(greatest(coalesce(p_limit,30),1),100)
 loop
  perform acsa_internal.acsa_rewards_wallet_lock(x.owner_id);
  select * into l from acsa_internal.acsa_rewards_lots where id=x.id for update;
  if not found or l.revoked_at is not null then continue;end if;
  c:=acsa_internal.acsa_rewards_counts(x.owner_id);basis_count:=(c->>x.basis)::integer;
  if basis_count>=x.threshold then continue;end if;
  update acsa_internal.acsa_rewards_lots set remaining_cents=0,revoked_at=now() where id=l.id;
  insert into acsa_internal.acsa_rewards_recovery(owner_id,order_id,reason)
  select l.owner_id,a.order_id,'goal-'||x.code||'-eligibility-reversed' from acsa_internal.acsa_rewards_allocations a where a.lot_id=l.id on conflict do nothing;
  n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function acsa_internal.acsa_rewards_reconcile_goals(integer) from public,anon,authenticated;


create or replace function public.acsa_rewards_reconcile_batch(p_limit integer default 30)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s acsa_internal.acsa_rewards_settings%rowtype; x record; outcome text; results jsonb:='{}'::jsonb; n integer:=0; goals_revoked integer:=0; lim integer:=least(greatest(coalesce(p_limit,30),1),100);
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
 goals_revoked:=acsa_internal.acsa_rewards_reconcile_goals(lim);
 return jsonb_build_object('processed',n,'goals_revoked',goals_revoked,'issuance_enabled',s.issuance_enabled,'outcomes',results);
end $$;