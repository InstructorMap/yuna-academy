-- Operations D1. No change to commercial switches, rates, budgets or existing coins.
begin;
create table acsa_internal.acsa_rewards_ops_control (
 id smallint primary key check(id=1), automatic_goals boolean not null default false,
 authorized_by uuid references auth.users(id), authorized_at timestamptz,
 check (not automatic_goals or (authorized_by is not null and authorized_at is not null))
);
insert into acsa_internal.acsa_rewards_ops_control(id) values(1);
create table acsa_internal.acsa_rewards_ops_runs (
 id bigint generated always as identity primary key, observed_at timestamptz not null default now(),
 status text not null check(status in ('pilot_closed','reconciled','review_required')),
 processed integer not null default 0 check(processed>=0),
 revoked integer not null default 0 check(revoked>=0), awarded integer not null default 0 check(awarded>=0),
 outcomes jsonb not null default '{}'::jsonb
);
alter table acsa_internal.acsa_rewards_ops_control enable row level security;
alter table acsa_internal.acsa_rewards_ops_runs enable row level security;
revoke all on acsa_internal.acsa_rewards_ops_control,acsa_internal.acsa_rewards_ops_runs from public,anon,authenticated;

create function public.acsa_rewards_ops_status()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('automatic_goals',c.automatic_goals,'scheduled',exists(select 1 from cron.job where jobname='acsa-rewards-operations-d1' and active),
 'last_run',(select jsonb_build_object('observed_at',r.observed_at,'status',r.status,'processed',r.processed,'revoked',r.revoked,'awarded',r.awarded,'outcomes',r.outcomes) from acsa_internal.acsa_rewards_ops_runs r order by r.id desc limit 1))
 from acsa_internal.acsa_rewards_ops_control c where c.id=1
$$;
revoke all on function public.acsa_rewards_ops_status() from public,anon,authenticated;
grant execute on function public.acsa_rewards_ops_status() to service_role;

-- Explicit consent to automatic goal awards, AFTER the separately authorized commercial release.
-- Never enables existing issuance, attribution, checkout or objective switches.
create function public.acsa_rewards_ops_set_auto(p_actor uuid,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_enabled is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 if p_enabled and not exists(select 1 from acsa_internal.acsa_rewards_settings where id=1 and issuance_enabled and attribution_enabled and checkout_enabled) then raise exception 'pilot_closed';end if;
 update acsa_internal.acsa_rewards_ops_control set automatic_goals=p_enabled,authorized_by=p_actor,authorized_at=now() where id=1;
 return public.acsa_rewards_ops_status();
end $$;
revoke all on function public.acsa_rewards_ops_set_auto(uuid,boolean) from public,anon,authenticated;
grant execute on function public.acsa_rewards_ops_set_auto(uuid,boolean) to service_role;

create function public.acsa_rewards_ops_run()
returns jsonb language plpgsql security definer set search_path='' as $$
declare s acsa_internal.acsa_rewards_settings%rowtype;c acsa_internal.acsa_rewards_ops_control%rowtype; p record; result jsonb;
 n integer:=0; g integer:=0; rejected integer:=0; rv integer:=0; state text;
begin
 if not pg_try_advisory_xact_lock(838201635101::bigint) then return jsonb_build_object('status','already_running');end if;
 select * into s from acsa_internal.acsa_rewards_settings where id=1 for share;
 select * into c from acsa_internal.acsa_rewards_ops_control where id=1 for share;
 if not coalesce(s.issuance_enabled and s.attribution_enabled and s.checkout_enabled,false) then
   state:='pilot_closed';result:='{}'::jsonb;
 else
  begin
   result:=public.acsa_rewards_reconcile_batch(30);
   n:=coalesce((result->>'processed')::int,0);rv:=coalesce((result->>'goals_revoked')::int,0);state:='reconciled';
   -- Goal awards must remain governed by an authorized admin and the existing verified-cash limit.
   if c.automatic_goals and exists(select 1 from public.acsa_admins where user_id=c.authorized_by) then
    for p in
     select a.referrer_id,g0.code
     from (select distinct referrer_id from acsa_internal.acsa_rewards_referrals) a cross join acsa_internal.acsa_rewards_goals g0
     cross join lateral (select public.acsa_rewards_progress(a.referrer_id) as pr) x
     where g0.enabled and (x.pr->>'can_share')::boolean and (x.pr->>g0.basis)::int>=g0.threshold
       and not exists(select 1 from acsa_internal.acsa_rewards_lots l where l.owner_id=a.referrer_id and l.campaign='goal-'||g0.code)
       and not exists(select 1 from acsa_internal.acsa_rewards_recovery r where r.owner_id=a.referrer_id and r.resolved_at is null)
     order by a.referrer_id,g0.threshold,g0.code limit 30
    loop
     begin
      if public.acsa_rewards_grant_goal(c.authorized_by,p.referrer_id,p.code)='available' then g:=g+1;end if;
     exception when others then rejected:=rejected+1;end;
    end loop;
   end if;
   result:=jsonb_build_object('reconciliation',result->'outcomes','goals_review_or_budget',rejected);
  exception when others then
   state:='review_required';n:=0;rv:=0;g:=0;result:=jsonb_build_object('reconciliation','review_required');
  end;
 end if;
 insert into acsa_internal.acsa_rewards_ops_runs(status,processed,revoked,awarded,outcomes) values(state,n,rv,g,result);
 -- Retain 90 days of aggregate, non-identifying operational history.
 delete from acsa_internal.acsa_rewards_ops_runs where observed_at<now()-interval '90 days';
 return jsonb_build_object('status',state,'processed',n,'revoked',rv,'awarded',g,'outcomes',result);
end $$;
revoke all on function public.acsa_rewards_ops_run() from public,anon,authenticated;
grant execute on function public.acsa_rewards_ops_run() to service_role;
select cron.schedule('acsa-rewards-operations-d1','*/30 * * * *','select public.acsa_rewards_ops_run()');
commit;
