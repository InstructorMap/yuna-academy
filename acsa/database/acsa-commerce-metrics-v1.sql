create function public.acsa_commerce_metrics() returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if (select auth.uid()) is null or coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.acsa_admins where user_id=(select auth.uid())) then raise exception 'not_admin'; end if;
 return (select jsonb_build_object('orders',count(*),'paid',count(*) filter(where status='paid'),'review',count(*) filter(where status='review'),'gross_cents',coalesce(sum(amount_cents) filter(where status='paid'),0)) from public.acsa_orders);
end $$;
revoke all on function public.acsa_commerce_metrics() from public,anon,authenticated;
grant execute on function public.acsa_commerce_metrics() to authenticated;
