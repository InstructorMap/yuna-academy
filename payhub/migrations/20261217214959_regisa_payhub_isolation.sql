-- Apply only to PayHub / Asari project, NOT YUNA.
create table public.payhub_regisa_orders(
 order_id uuid primary key, amount_cents bigint not null check(amount_cents>0), collector_id text not null,
 status text not null default 'creating' check(status in ('creating','checkout','review')), preference_id text,
 checkout_url text, expires_at timestamptz not null, created_at timestamptz not null default now()
);
alter table public.payhub_regisa_orders enable row level security;
revoke all on public.payhub_regisa_orders from public,anon,authenticated;
grant all on public.payhub_regisa_orders to service_role;
