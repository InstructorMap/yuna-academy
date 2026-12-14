begin;
-- Pilot admission is separate from financial activation. Maximum 30 simultaneous approved partners.
create or replace function public.acsa_partner_review(p_actor uuid,p_code text,p_status text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare n int; existing text;
begin
 if p_actor is null or not exists(select 1 from public.acsa_admins where user_id=p_actor) then raise exception 'forbidden';end if;
 if p_status is null or p_status not in ('approved','suspended') then raise exception 'invalid_status';end if;
 perform pg_advisory_xact_lock(20261214,36030);
 select status into existing from public.acsa_partners where code=p_code and user_id<>p_actor;
 if not found or existing=p_status then return jsonb_build_object('changed',0);end if;
 if p_status='approved' and (select count(*) from public.acsa_partners where status='approved')>=30 then raise exception 'pilot_capacity';end if;
 update public.acsa_partners set status=p_status where code=p_code and user_id<>p_actor and status<>p_status;
 get diagnostics n=row_count;
 return jsonb_build_object('changed',n);
end $$;
revoke all on function public.acsa_partner_review(uuid,text,text) from public,anon,authenticated;
grant execute on function public.acsa_partner_review(uuid,text,text) to service_role;
commit;