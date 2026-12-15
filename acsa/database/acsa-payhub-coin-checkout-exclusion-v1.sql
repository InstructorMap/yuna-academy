begin;
create or replace function public.acsa_tariff_begin_order(p_user uuid,p_charge uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.acsa_tariff_contracts%rowtype;d public.acsa_tariff_charges%rowtype;o public.acsa_tariff_orders%rowtype;e public.acsa_enrollments%rowtype;
begin
 select t.* into c from public.acsa_tariff_contracts t join public.acsa_tariff_charges x on x.contract_id=t.id where x.id=p_charge and t.user_id=p_user;
 if not found then raise exception 'charge_unavailable';end if;
 select * into e from public.acsa_enrollments where user_id=c.user_id and course_id=c.course_id for update;
 perform 1 from public.acsa_tariff_contracts where id=c.id for update;
 select * into d from public.acsa_tariff_charges where id=p_charge for update;
 -- Same contract/charge locks as the reservation. Until a net-settlement route
 -- is approved, an active reservation must not coexist with a gross checkout.
 if exists(select 1 from public.acsa_partner_coin_reservations where charge_id=d.id and state='reserved' and expires_at>clock_timestamp()) then raise exception 'coin_reservation_requires_review';end if;
 if d.status<>'pending' or exists(select 1 from public.acsa_tariff_charges x where x.contract_id=c.id and (x.status='review' or (x.sequence<d.sequence and x.status<>'paid'))) then raise exception 'charge_not_payable';end if;
 if (d.concept in ('registration','full') and e.status<>'pending') or (d.concept='installment' and e.status not in ('active','completed')) or (d.concept='gda' and e.status<>'completed') then raise exception 'academic_status';end if;
 select * into o from public.acsa_tariff_orders where charge_id=d.id and status in ('creating','checkout','paid','review') for update;
 if found then if o.status='checkout' and o.expires_at>now() then return to_jsonb(o)||jsonb_build_object('reuse',true,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);end if;raise exception 'order_review_required';end if;
 insert into public.acsa_tariff_orders(charge_id,amount_cents) values(d.id,d.amount_cents) returning * into o;
 return to_jsonb(o)||jsonb_build_object('reuse',false,'concept',d.concept,'course_id',c.course_id,'sequence',d.sequence);
end $$;
revoke all on function public.acsa_tariff_begin_order(uuid,uuid) from public,anon,authenticated;
grant execute on function public.acsa_tariff_begin_order(uuid,uuid) to service_role;
commit;