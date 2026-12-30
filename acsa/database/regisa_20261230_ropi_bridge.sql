create function regisa_private.ropi_manager() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.acsa_admins where user_id=auth.uid()) or exists(select 1 from public.acsa_staff_roles where active and role='director' and user_id=auth.uid())
$$;
create function regisa_private.ropi_eligible(person uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.acsa_admins where user_id=person) or exists(select 1 from public.acsa_staff_roles where active and role='director' and user_id=person) or exists(select 1 from public.acsa_instructor_assignments where active and user_id=person)
$$;
create table public.ropi_bridge(
 work uuid primary key references public.regisa_works(id), shared_at timestamptz default now(), assigned uuid, stopped timestamptz,
 favorable boolean, published_url text, corrected boolean default false);
create table public.ropi_log(
 id bigint generated always as identity primary key,work uuid references public.ropi_bridge(work) not null, actor uuid not null, action text not null, note text not null, occurred timestamptz default now());
alter table public.ropi_bridge enable row level security;
alter table public.ropi_log enable row level security;
revoke all on public.ropi_bridge,public.ropi_log from public,anon,authenticated;
create function regisa_private.ropi_reader(person uuid) returns boolean language sql stable security definer set search_path='' as $$
 select regisa_private.ropi_manager() or (person=auth.uid() and regisa_private.ropi_eligible(person))
$$;
create function regisa_private.ropi_pdf(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.ropi_bridge b join public.regisa_works w on w.id=b.work where path=w.owner_id::text||'/'||w.id::text||'.pdf' and b.stopped is null and w.withdrawn is null and b.assigned=auth.uid() and regisa_private.ropi_eligible(auth.uid()))
$$;
revoke all on function regisa_private.ropi_manager(),regisa_private.ropi_eligible(uuid),regisa_private.ropi_reader(uuid),regisa_private.ropi_pdf(text) from public,anon,authenticated;
grant execute on function regisa_private.ropi_pdf(text) to authenticated;
create policy ropi_acsa_pdf on storage.objects for select to authenticated using(bucket_id='regisa-ropi' and regisa_private.ropi_pdf(name));
create function public.ropi_cases(campus boolean default false) returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('manager',regisa_private.ropi_manager(),'uid',auth.uid(),'cases',coalesce(jsonb_agg(
 jsonb_build_object('id',w.id,'title',w.title,'author',w.author_name,'edition',w.edition,'state',w.state,'digest',w.digest,'service',w.service,'scope',w.scope,'assigned',b.assigned,'stopped',b.stopped,'favorable',b.favorable,'published',b.published_url,'corrected',b.corrected,'path',case when b.assigned=auth.uid() then w.owner_id::text||'/'||w.id::text||'.pdf' end,
 'events',(select jsonb_agg(jsonb_build_object('action',l.action,'note',l.note,'date',l.occurred) order by l.id) from public.ropi_log l where l.work=b.work)) order by b.shared_at desc),'[]'::jsonb))
from public.ropi_bridge b join public.regisa_works w on w.id=b.work where case when campus then b.stopped is null and w.withdrawn is null and w.owner_id<>auth.uid() and regisa_private.ropi_reader(b.assigned) else w.owner_id=auth.uid() or regisa_private.is_staff() end
$$;
create function public.ropi_transfer(work_id uuid, operation text, detail text default '', person uuid default null, fingerprint text default null) returns void
language plpgsql security definer set search_path='' as $$
declare w public.regisa_works; b public.ropi_bridge; me uuid:=auth.uid(); mgr boolean:=regisa_private.ropi_manager();
begin
 select * into strict w from public.regisa_works where id=work_id and withdrawn is null for update;
 select * into b from public.ropi_bridge where work=work_id for update;
 if me is null or b.stopped is not null or length(detail)>8000 then raise exception 'unavailable'; end if;
 if operation='Derivar' and w.owner_id=me and w.service in ('Editorial ACSA','Revisión técnica') and w.paid_at is not null and w.state in ('Revisada','Registrada') then
 insert into public.ropi_bridge(work) values(work_id);
 detail:='Autorización del titular para revisión privada en ACSA.';
 elsif b.work is null then raise exception 'not_shared';
 elsif operation='Cerrar acceso' and (w.owner_id=me or mgr) then
 update public.ropi_bridge set stopped=now() where work=work_id;
 detail:='Acceso académico y distintivos ACSA desactivados.';
 elsif operation='Autorización editorial' and me=w.owner_id and b.corrected and w.service='Editorial ACSA' and w.state='Registrada' then
 detail:='El titular solicita publicar esta edición bajo contrato editorial separado.';
 elsif me=w.owner_id then raise exception 'owner_cannot_review';
 elsif operation='Asignar' and mgr and person<>w.owner_id and regisa_private.ropi_eligible(person) then
 update public.ropi_bridge set assigned=person where work=work_id;
 detail:='Evaluador asignado por la dirección académica.';
 elsif operation in ('Favorable','Con observaciones','Corrección editorial') and b.assigned=me and regisa_private.ropi_eligible(me) and fingerprint=w.digest and length(trim(detail))>=40 and b.published_url is null then
 if operation='Corrección editorial' and w.service<>'Editorial ACSA' then raise exception 'wrong_service';end if;
 if operation='Favorable' and w.service<>'Revisión técnica' then raise exception 'wrong_service';end if;
 update public.ropi_bridge set favorable=case when w.service='Revisión técnica' then operation='Favorable' else null end,corrected=operation='Corrección editorial' where work=work_id;
 elsif operation='Publicada' and mgr and b.corrected and b.published_url is null and w.service='Editorial ACSA' and w.state='Registrada' and detail ~ '^https://(www[.])?acsaedu[.]com[.]ar/[^[:space:]]+$' and exists(select from public.ropi_log l where l.work=work_id and l.action='Autorización editorial') then
 update public.ropi_bridge set published_url=detail where work=work_id;
 else raise exception 'invalid_action'; end if;
 insert into public.ropi_log(work,actor,action,note) values(work_id,me,operation,detail);
end $$;
create function public.ropi_marks(work_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('favorable',b.favorable,'published',b.published_url) from public.regisa_works w join public.ropi_bridge b on w.id=b.work where w.id=work_id and w.publish and w.state='Registrada' and b.stopped is null
$$;
revoke all on function public.ropi_cases(boolean),public.ropi_transfer(uuid,text,text,uuid,text),public.ropi_marks(uuid) from public,anon,authenticated;
grant execute on function public.ropi_cases(boolean),public.ropi_transfer(uuid,text,text,uuid,text) to authenticated;
grant execute on function public.ropi_marks(uuid) to anon,authenticated;
