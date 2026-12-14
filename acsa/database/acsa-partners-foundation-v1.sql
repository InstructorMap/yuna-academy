begin;
-- ACSA Partners v1: additive, no payment or wallet operations enabled.
create table public.acsa_partner_program (
 id smallint primary key check(id=1),
 operations_enabled boolean not null default false check(not operations_enabled),
 currency text not null default 'ARS' check(currency='ARS'),
 lookback_days integer not null default 90 check(lookback_days=90),
 attribution_days integer not null default 30 check(attribution_days=30),
 hold_days integer not null default 15 check(hold_days>=15),
 minimum_payout_cents bigint not null default 2000000 check(minimum_payout_cents>0),
 conversion_bonus_bps integer not null default 2000 check(conversion_bonus_bps between 0 and 2000),
 max_redemption_bps integer not null default 2000 check(max_redemption_bps between 0 and 2000),
 coin_valid_months integer not null default 12 check(coin_valid_months=12),
 gda_commission_bps integer not null default 0 check(gda_commission_bps=0),
 terms_version text not null default 'pilot-v1'
);
insert into public.acsa_partner_program(id) values(1);
create table public.acsa_partner_tiers (
 code text primary key check(code in ('partner','silver','gold','elite')),
 label text not null,
 minimum_sales integer not null unique check(minimum_sales>=0),
 registration_bps integer not null check(registration_bps between 0 and 3500),
 installment_bps integer not null check(installment_bps between 0 and 1000)
);
insert into public.acsa_partner_tiers values
 ('partner','Partner',0,2000,500),('silver','Silver Partner',5,2500,700),
 ('gold','Gold Partner',15,3000,1000),('elite','Elite Partner',30,3500,1000);
create table public.acsa_partners (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete restrict,
 code text not null unique check(code ~ '^[A-Z0-9]{8,24}$'),
 status text not null default 'pending' check(status in ('pending','approved','suspended')),
 tier_code text not null default 'partner' references public.acsa_partner_tiers(code),
 accepted_terms_version text not null,
 accepted_terms_at timestamptz not null default now(),
 created_at timestamptz not null default now()
);
create table public.acsa_partner_ledger (
 id uuid primary key default gen_random_uuid(),
 partner_id uuid not null references public.acsa_partners(id) on delete restrict,
 operation_id uuid not null,
 line_no smallint not null check(line_no>0),
 unit text not null check(unit in ('ARS_CENT','AC_CENT')),
 bucket text not null check(bucket in ('pending','available','reserved','coins')),
 amount bigint not null check(amount<>0 and amount between -100000000000 and 100000000000),
 event_type text not null check(event_type in ('commission','release','reversal','payout_reserve','payout_settle','payout_cancel','convert','redeem','expire')),
 created_at timestamptz not null default now(),
 unique(operation_id,line_no),
 check((unit='AC_CENT' and bucket='coins') or (unit='ARS_CENT' and bucket in ('pending','available','reserved')))
);
create index acsa_partner_ledger_partner_idx on public.acsa_partner_ledger(partner_id,created_at);
alter table public.acsa_partner_program enable row level security;
alter table public.acsa_partner_tiers enable row level security;
alter table public.acsa_partners enable row level security;
alter table public.acsa_partner_ledger enable row level security;
revoke all on public.acsa_partner_program,public.acsa_partner_tiers,public.acsa_partners,public.acsa_partner_ledger from public,anon,authenticated,service_role;
-- Foundation is read-only over the API even for service_role; subsequent migrations introduce controlled write RPCs.
grant select on public.acsa_partner_program,public.acsa_partner_tiers,public.acsa_partners,public.acsa_partner_ledger to authenticated,service_role;
create policy partner_program_read on public.acsa_partner_program for select to authenticated using ((select auth.uid()) is not null and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy partner_tier_read on public.acsa_partner_tiers for select to authenticated using ((select auth.uid()) is not null and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy partner_self_read on public.acsa_partners for select to authenticated using (user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy partner_ledger_self_read on public.acsa_partner_ledger for select to authenticated using (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_partners p where p.id=partner_id and p.user_id=(select auth.uid())));
comment on table public.acsa_partner_ledger is 'Unposted foundation; no API writes or economic operations until transactional payment and reconciliation gates are implemented. AC_CENT is 1/100 of one internal academic credit, not currency.';
do $test$ begin
 if (select count(*) from public.acsa_partner_tiers)<>4 then raise exception 'tier seed failure'; end if;
 if exists(select 1 from public.acsa_partner_program where operations_enabled) then raise exception 'release must stay disabled';end if;
 if has_table_privilege('authenticated','public.acsa_partner_ledger','INSERT') or has_table_privilege('anon','public.acsa_partner_ledger','SELECT') or has_table_privilege('service_role','public.acsa_partner_ledger','INSERT') then raise exception 'unexpected privilege';end if;
end $test$;
commit;
