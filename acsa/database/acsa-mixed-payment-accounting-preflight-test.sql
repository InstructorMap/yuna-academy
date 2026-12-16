-- Read-only assertions; execute as a privileged database test role.
do $$ declare r jsonb;begin
r:=acsa_internal.acsa_mixed_payment_amounts(7500000,1500000,7500000,2000,6000000);
if (r->>'cash_cents')::bigint<>6000000 or (r->>'commission_base_cents')::bigint<>6000000 then raise exception 'net incorrect';end if;
r:=acsa_internal.acsa_mixed_payment_amounts(5000000,800000,4000000,2000,4200000);
if (r->>'max_credit_cents')::bigint<>800000 then raise exception 'cap incorrect';end if;
begin perform acsa_internal.acsa_mixed_payment_amounts(7500000,1500001,7500000,2000,null);raise exception 'unexpected success';exception when raise_exception then if sqlerrm<>'mixed_cap_exceeded' then raise;end if;end;
begin perform acsa_internal.acsa_mixed_payment_amounts(7500000,1500000,7500000,2000,7500000);raise exception 'unexpected success';exception when raise_exception then if sqlerrm<>'mixed_provider_amount_mismatch' then raise;end if;end;
begin perform acsa_internal.acsa_mixed_payment_amounts(7500000,7500000,7500000,10000,0);raise exception 'unexpected success';exception when raise_exception then if sqlerrm<>'mixed_invalid_amount' then raise;end if;end;
begin perform acsa_internal.acsa_mixed_payment_preflight('00000000-0000-0000-0000-000000000001');raise exception 'unexpected success';exception when raise_exception then if sqlerrm<>'reservation_unavailable' then raise;end if;end;
if has_function_privilege('authenticated','acsa_internal.acsa_mixed_payment_preflight(uuid)','execute') or has_function_privilege('anon','acsa_internal.acsa_mixed_payment_amounts(bigint,bigint,bigint,integer,bigint)','execute') then raise exception 'unexpected public access';end if;
end $$;
