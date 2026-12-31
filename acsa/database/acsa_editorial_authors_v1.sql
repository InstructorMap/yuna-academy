create table public.acsa_pitches(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references auth.users(id),
 title text not null check(length(trim(title)) between 3 and 160),
 byline text not null check(length(trim(byline)) between 3 and 130),
 synopsis text not null check(length(trim(synopsis)) between 40 and 3000),
 package text not null check(package in ('Esencial','Profesional','Multimedia','Institucional')),
 created_at timestamptz not null default now(), state text not null default 'Recibida',
 feedback text, offer_ars integer, accepted_at timestamptz, work uuid unique references public.regisa_works(id),
 agreement text, sale_sku text, sale_edition text, share numeric(5,2) check(share between 0 and 100),
 unique(owner_id,title,package));
create table public.acsa_pitch_history(
 id bigint generated always as identity primary key, pitch uuid not null references public.acsa_pitches,
 actor uuid not null default auth.uid(), action text not null, detail text, happened timestamptz default now());
create table public.acsa_royalty_items(
 order_id uuid primary key references public.acsa_editorial_orders, pitch uuid not null references public.acsa_pitches,
 gross bigint not null, net bigint not null check(net between 0 and gross), author_due bigint not null check(author_due between 0 and net),
 recorded_by uuid not null default auth.uid(), created_at timestamptz not null default now(),
 basis text not null, settlement text, settled_at timestamptz,settled_by uuid);
alter table public.acsa_pitches enable row level security;
alter table public.acsa_pitch_history enable row level security;
alter table public.acsa_royalty_items enable row level security;
revoke all on public.acsa_pitches,public.acsa_pitch_history,public.acsa_royalty_items from public,anon,authenticated;
create function public.acsa_pitch_submit(t text,author text,summary_text text,plan text) returns uuid
language plpgsql security definer set search_path='' as $$
declare k uuid;
begin
 if not exists(select from auth.users where id=auth.uid() and email_confirmed_at is not null and not is_anonymous) then raise exception 'verify';end if;
 insert into public.acsa_pitches(title,byline,synopsis,package) values(trim(t),trim(author),trim(summary_text),plan) returning id into k;
 insert into public.acsa_pitch_history(pitch,action) values(k,'Recibida');return k;
end $$;
create function public.acsa_pitch_action(k uuid,op text,note text default null,amount bigint default null,ref uuid default null,rate numeric default null,product text default null)
returns void language plpgsql security definer set search_path='' as $$
declare p public.acsa_pitches; admin_ok boolean; o public.acsa_editorial_orders;
begin
 select * into strict p from public.acsa_pitches where id=k for update;
 admin_ok:=regisa_private.ropi_manager() and p.owner_id<>auth.uid();
 if length(note)>3000 then raise exception 'too_long';end if;
 if op='Aceptar' and p.owner_id=auth.uid() and p.state='Presupuestada' and amount=p.offer_ars and note=p.feedback then
 update public.acsa_pitches set state='Aceptada',accepted_at=now() where id=k;
 elsif op='Retirar' and p.owner_id=auth.uid() and p.state in ('Recibida','Presupuestada') then
 update public.acsa_pitches set state='Retirada' where id=k;
 elsif not coalesce(admin_ok,false) or coalesce(length(trim(note)),0)<5 then raise exception 'forbidden';
 elsif op='Presupuestar' and p.state in ('Recibida','Presupuestada') and amount between 1 and 50000000 then
 update public.acsa_pitches set state='Presupuestada',feedback=note,offer_ars=amount where id=k;
 elsif op='Declinar' and p.state in ('Recibida','Presupuestada') then
 update public.acsa_pitches set state='Declinada',feedback=note,offer_ars=null where id=k;
 elsif op='Contrato' and p.state='Aceptada' and rate between 0 and 100 and rate=round(rate,2)
 and exists(select from public.regisa_works w join public.ropi_bridge b on b.work=w.id where w.id=ref and w.owner_id=p.owner_id and w.withdrawn is null and b.stopped is null and w.service='Editorial ACSA') then
 select sku,edition into strict p.sale_sku,p.sale_edition from public.acsa_editorial_products where sku=product;
 update public.acsa_pitches set sale_sku=p.sale_sku,sale_edition=p.sale_edition,agreement=note,share=rate,work=ref,state='Contratada' where id=k;
 elsif op='Liquidar' and p.state='Contratada' and exists(select from public.ropi_bridge b join public.regisa_works w on w.id=b.work where b.work=p.work and b.stopped is null and w.state='Registrada' and b.published_url is not null) then
 select * into strict o from public.acsa_editorial_orders where id=ref and status='paid' and validation_only=false and sku=p.sale_sku and edition=p.sale_edition and currency='ARS' and paid_at is not null and paid_at>=p.accepted_at for update;
 if amount is null or amount<0 or amount>o.price_cents then raise exception 'net'; end if;
 insert into public.acsa_royalty_items(order_id,pitch,gross,net,author_due,basis)
 values(ref,k,o.price_cents,amount,round(amount*p.share/100),note);
 elsif op='Registrar pago' then
 perform 1 from public.acsa_editorial_orders where id=ref and status='paid' and validation_only=false for update;
 if not found then raise exception 'order'; end if;
 update public.acsa_royalty_items set settlement=note,settled_at=now(),settled_by=auth.uid() where pitch=k and order_id=ref and settled_at is null;
 if not found then raise exception 'settlement';end if;
 else raise exception 'invalid_transition';end if;
 insert into public.acsa_pitch_history(pitch,action,detail) values(k,op,note);
end $$;
create function public.acsa_pitch_panel() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('manager',regisa_private.ropi_manager(),'items',coalesce(jsonb_agg(
 (to_jsonb(p)-'owner_id')||jsonb_build_object('mine',p.owner_id=auth.uid(),'sales',coalesce(
 (select jsonb_agg(jsonb_build_object('order',i.order_id,'gross',i.gross,'net',i.net,'due',i.author_due,'paid',i.settled_at,'basis',i.basis,'valid',o.status='paid' and o.validation_only=false,'date',o.paid_at,'sku',o.sku) order by i.created_at desc)
 from public.acsa_royalty_items i join public.acsa_editorial_orders o on o.id=i.order_id where i.pitch=p.id),'[]'::jsonb))
 order by p.created_at desc),'[]'::jsonb)) from public.acsa_pitches p where p.owner_id=auth.uid() or regisa_private.ropi_manager()
$$;
revoke all on function public.acsa_pitch_submit(text,text,text,text),public.acsa_pitch_action(uuid,text,text,bigint,uuid,numeric,text),public.acsa_pitch_panel() from public,anon,authenticated;
grant execute on function public.acsa_pitch_submit(text,text,text,text),public.acsa_pitch_action(uuid,text,text,bigint,uuid,numeric,text),public.acsa_pitch_panel() to authenticated;
