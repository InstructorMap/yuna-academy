-- D2: actual referral levels are based on verified, non-reversed initial
-- payments (not on wallet balance). All extra goals remain disabled.
create table acsa_internal.acsa_rewards_goals (
 code text primary key,
 label text not null,
 basis text not null check(basis in ('attributed','paid')),
 threshold integer not null check(threshold>0),
 coin_cents bigint not null check(coin_cents>0 and coin_cents<=1500000),
 enabled boolean not null default false
);
insert into acsa_internal.acsa_rewards_goals(code,label,basis,threshold,coin_cents) values
('first-qualified','Primera invitación verificada','attributed',1,100000),
('three-referred','Tres referidos efectivos','paid',3,300000),
('five-referred','Cinco referidos efectivos','paid',5,500000),
('ten-referred','Diez referidos efectivos','paid',10,1000000);
alter table acsa_internal.acsa_rewards_goals enable row level security;
revoke all on table acsa_internal.acsa_rewards_goals from public,anon,authenticated;

create or replace function acsa_internal.acsa_rewards_counts(p_actor uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'attributed',(select count(*) from acsa_internal.acsa_rewards_referrals where referrer_id=p_actor),
 'paid',(select count(*) from acsa_internal.acsa_rewards_referrals r where r.referrer_id=p_actor and exists(
 select 1 from public.acsa_tariff_contracts c join public.acsa_tariff_charges d on d.contract_id=c.id
 join public.acsa_tariff_orders o on o.charge_id=d.id join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=o.paid_payment_id
 where c.user_id=r.referred_id and c.course_id=r.course_id and c.created_at>=r.created_at and c.created_at<=r.created_at+interval '30 days'
 and d.concept in ('registration','full') and d.status='paid' and o.status='paid' and e.status='approved' and e.amount_cents=o.amount_cents
 and o.paid_at<=now()-interval '15 days'
 and exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and v.verified_charge_id=d.id and v.verified_payment_id=o.paid_payment_id and v.verified_collector_id=o.collector_id and v.classification='approved' and v.refunded_cents=0 and v.amount_cents=o.amount_cents and v.local_status='paid')
 and not exists(select 1 from public.acsa_payhub_verifications v where v.order_id=o.id and (v.classification in ('refunded','charged_back') or (v.classification='partial_refund' and v.refunded_cents>0)))
 and not exists(select 1 from public.acsa_partner_referrals pr where pr.student_id=r.referred_id and pr.course_id=r.course_id)
 )))
$$;
create or replace function public.acsa_rewards_progress(p_actor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c jsonb; paid integer; attributed integer; sharing boolean;
begin
 if p_actor is null or not exists(select 1 from public.acsa_students where user_id=p_actor) then raise exception 'unknown_student';end if;
 c:=acsa_internal.acsa_rewards_counts(p_actor);paid:=(c->>'paid')::integer;attributed:=(c->>'attributed')::integer;
 sharing:=exists(select 1 from public.acsa_enrollments where user_id=p_actor and status in ('active','completed'))
 and not exists(select 1 from public.acsa_admins where user_id=p_actor)
 and not exists(select 1 from public.acsa_staff_roles where user_id=p_actor and active)
 and not exists(select 1 from public.acsa_instructor_assignments where user_id=p_actor and active)
 and not exists(select 1 from public.acsa_partners where user_id=p_actor and status='approved');
 return c||jsonb_build_object('can_share',sharing,'level',case when paid>=10 then 'platinum' when paid>=5 then 'gold' when paid>=3 then 'silver' when paid>=1 then 'bronze' else 'member' end,
 'next_threshold',case when paid>=10 then null when paid>=5 then 10 when paid>=3 then 5 when paid>=1 then 3 else 1 end,
 'goals',coalesce((select jsonb_agg(jsonb_build_object('code',g.code,'label',g.label,'basis',g.basis,'threshold',g.threshold,'coin_cents',g.coin_cents,'enabled',g.enabled,
 'progress',case when g.basis='paid' then paid else attributed end,
 'awarded',exists(select 1 from acsa_internal.acsa_rewards_lots l where l.owner_id=p_actor and l.campaign='goal-'||g.code and l.revoked_at is null)) order by g.threshold,g.code) from acsa_internal.acsa_rewards_goals g),'[]'::jsonb));
end $$;

-- Admin-reviewed, one award per objective, funded and 12-month expiry.
-- No awards tied to raw clicks, duplicate accounts, or unconfirmed provider payments.
create or replace function public.acsa_rewards_grant_goal(p_admin uuid,p_actor uuid,p_goal text)
returns text language plpgsql security definer set search_path='' as $$
declare g acsa_internal.acsa_rewards_goals%rowtype; p jsonb; m date; basis_count integer;
begin
 if not exists(select 1 from public.acsa_admins where user_id=p_admin) then raise exception 'forbidden';end if;
 select * into g from acsa_internal.acsa_rewards_goals where code=p_goal and enabled for share;
 if not found then raise exception 'goal_disabled';end if;
 perform acsa_internal.acsa_rewards_wallet_lock(p_actor);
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

create or replace function public.acsa_rewards_metrics()
returns jsonb language sql stable security definer set search_path='' as $$
 select public.acsa_rewards_treasury()||jsonb_build_object(
 'paid_referrals',(select coalesce(sum((acsa_internal.acsa_rewards_counts(referrer_id)->>'paid')::integer),0) from (select distinct referrer_id from acsa_internal.acsa_rewards_referrals) r),
 'goal_awards',(select count(*) from acsa_internal.acsa_rewards_lots where campaign like 'goal-%' and revoked_at is null),
 'goals_enabled',(select count(*) from acsa_internal.acsa_rewards_goals where enabled),
 'coin_used_cents',(select coalesce(sum(coin_cents),0) from acsa_internal.acsa_rewards_orders where state='paid'),
 'verified_gross_cash_month_cents',(select coalesce(sum(o.amount_cents),0) from public.acsa_tariff_orders o join public.acsa_tariff_payment_events e on e.order_id=o.id and e.payment_id=o.paid_payment_id where o.status='paid' and e.status='approved' and e.amount_cents=o.amount_cents and (o.paid_at at time zone 'America/Argentina/Buenos_Aires')::date>=date_trunc('month',now() at time zone 'America/Argentina/Buenos_Aires')::date),
 'program_status',case when (public.acsa_rewards_treasury()->>'checkout_enabled')::boolean then 'checkout_enabled' else 'pilot_closed' end)
$$;
revoke all on function acsa_internal.acsa_rewards_counts(uuid),public.acsa_rewards_progress(uuid),public.acsa_rewards_grant_goal(uuid,uuid,text),public.acsa_rewards_metrics() from public,anon,authenticated;
grant execute on function public.acsa_rewards_progress(uuid),public.acsa_rewards_grant_goal(uuid,uuid,text),public.acsa_rewards_metrics() to service_role;
