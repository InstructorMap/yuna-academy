create or replace function public.ropi_budget(work uuid,action text,amount int default null,detail text default null)
returns void language plpgsql security definer set search_path='' as $$
declare w public.regisa_works; adm boolean;
begin
 select * into strict w from public.regisa_works where id=work and state in ('Recibida','Revisada') for update;
 adm:=w.owner_id<>auth.uid() and exists(select from public.regisa_staff where user_id=auth.uid() and active and role='admin');
 if adm and action='Cotizar' and w.accepted_at is null and length(trim(detail)) between 15 and 2000 and (case w.service
 when 'Registro' then amount=49000
 when 'Asistencia DNDA' then amount=85000
 when 'Revisión técnica' then amount>=195000
 when 'Editorial ACSA' then amount>=54800
 else false end) then
 update public.regisa_works set quote_ars=amount,scope=detail,quoted_at=now() where id=work;
 elsif action='Aceptar' and w.owner_id=auth.uid() and w.accepted_at is null and amount=w.quote_ars and detail=w.scope then
 update public.regisa_works set accepted_at=now() where id=work;
 elsif adm and action='Enlace' and w.accepted_at is not null and w.paid_at is null and detail ~ '^https://(mp[.]ago[.]la|www[.]mercadopago[.]com[.]ar)/[A-Za-z0-9_?&=./%-]+$' then
 update public.regisa_works set payment_url=detail where id=work;
 elsif adm and action='Confirmar' and w.accepted_at is not null and w.paid_at is null and amount=w.quote_ars and detail ~ '^[0-9]{6,30}$' then
 update public.regisa_works set paid_at=now(),payment_reference=detail,confirmed_by=auth.uid() where id=work;
 else raise exception 'invalid_budget_action'; end if;
end $$;
revoke all on function public.ropi_budget(uuid,text,int,text) from public,anon;
grant execute on function public.ropi_budget(uuid,text,int,text) to authenticated;
