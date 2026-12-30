-- Private, immutable PDF deposits. Public metadata only after review and consent.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('regisa-ropi','regisa-ropi',false,26214400,array['application/pdf']);
create table public.regisa_works(
 id uuid primary key, owner_id uuid not null references auth.users(id),
 title text not null check(length(trim(title)) between 3 and 200),
 author_name text not null check(length(trim(author_name)) between 3 and 160),
 edition text not null check(length(trim(edition)) between 1 and 60),
 category int not null check(category between 1 and 10),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 publish boolean not null, service text not null check(service in ('Registro','Revisión técnica','Editorial ACSA','Asistencia DNDA')),
 consent_version text not null default 'ropi-v1', received timestamptz not null default now(),
 state text not null default 'Recibida', report text, reviewer uuid, reviewed timestamptz,
 issued timestamptz, issuer uuid, withdrawn timestamptz, unique(owner_id,digest));
alter table public.regisa_works enable row level security;
revoke all on public.regisa_works from public,anon,authenticated;
grant select on public.regisa_works to authenticated;
create policy works_read on public.regisa_works for select to authenticated using(owner_id=(select auth.uid()) or (select regisa_private.is_staff()));
create policy ropi_upload on storage.objects for insert to authenticated with check(
 bucket_id='regisa-ropi' and name ~ ('^'||auth.uid()::text||'/[a-f0-9-]{36}[.]pdf$'));
create policy ropi_access on storage.objects for select to authenticated using(
 bucket_id='regisa-ropi' and (split_part(name,'/',1)=auth.uid()::text or (select regisa_private.is_staff())));
create function public.ropi_submit(work uuid, title_in text, author_in text, edition_in text, category_in int, sha text, visible boolean, requested text, consent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if consent is not true or not exists(select from storage.objects where bucket_id='regisa-ropi' and name=auth.uid()::text||'/'||work::text||'.pdf') then raise exception 'missing_deposit'; end if;
 insert into public.regisa_works(id,owner_id,title,author_name,edition,category,digest,publish,service)
 values(work,auth.uid(),title_in,author_in,edition_in,category_in,sha,visible,requested);
end $$;
create function public.ropi_act(work uuid, action text, note text default null, sha text default null)
returns void language plpgsql security definer set search_path='' as $$
declare w public.regisa_works; staff_role text;
begin
 select * into strict w from public.regisa_works where id=work for update;
 select role into staff_role from public.regisa_staff where user_id=auth.uid() and active;
 if action='Retirar' and (w.owner_id=auth.uid() or staff_role='admin') and w.withdrawn is null then
 update public.regisa_works set state='Retirada',withdrawn=now(),publish=false where id=work;
 elsif staff_role in ('admin','reviewer') and w.owner_id<>auth.uid() and w.state='Recibida' and action in ('Revisada','Observada') and length(trim(note)) between 20 and 8000 and sha=w.digest then
 update public.regisa_works set state=action,report=note,reviewer=auth.uid(),reviewed=now() where id=work;
 elsif staff_role='admin' and w.owner_id<>auth.uid() and w.state='Revisada' and action='Registrar' then
 update public.regisa_works set state='Registrada',issued=now(),issuer=auth.uid() where id=work;
 else raise exception 'invalid_action'; end if;
end $$;
create function public.ropi_lookup(work uuid default null)
returns table(id uuid,title text,author_name text,edition text,category int,issued timestamptz,digest text)
language sql stable security definer set search_path='' as $$
select id,title,author_name,edition,category,issued,digest from public.regisa_works where publish and state='Registrada' and (work is null or id=work) order by issued desc limit 100
$$;
revoke all on function public.ropi_submit(uuid,text,text,text,int,text,boolean,text,boolean),public.ropi_act(uuid,text,text,text),public.ropi_lookup(uuid) from public,anon,authenticated;
grant execute on function public.ropi_submit(uuid,text,text,text,int,text,boolean,text,boolean),public.ropi_act(uuid,text,text,text) to authenticated;
grant execute on function public.ropi_lookup(uuid) to anon,authenticated;
