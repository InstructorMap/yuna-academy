-- User-approved scoped commercial release: existing valid Coins only; no partner payouts or conversion.
update acsa_internal.acsa_mixed_checkout_control set enabled=true where id=1;
