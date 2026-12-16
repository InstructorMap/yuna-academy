-- Applied migration 20261216021156: server-only access to columns needed by checkout.
-- No client grants and no reservation mutation privileges.
grant select (charge_id, state, expires_at) on public.acsa_partner_coin_reservations to service_role;
