begin;
create or replace function acsa_internal.acsa_push_dispatch_tick()
returns bigint language plpgsql security definer set search_path='' as $$
declare bearer text;request_id bigint;
begin
 if not (select enabled from acsa_internal.acsa_push_config where id) then return null;end if;
 select decrypted_secret into bearer from vault.decrypted_secrets where name='acsa_push_worker_secret' limit 1;
 if bearer is null or length(bearer)<32 then return null;end if;
 select net.http_post(url:='https://mlqnagmbbtmcounefmvz.supabase.co/functions/v1/acsa-campus-push',headers:=jsonb_build_object('Authorization','Bearer '||bearer,'Content-Type','application/json'),body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;
 return request_id;
end $$;
revoke all on function acsa_internal.acsa_push_dispatch_tick() from public,anon,authenticated,service_role;
commit;
