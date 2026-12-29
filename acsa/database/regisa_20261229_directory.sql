create table public.regisa_profile_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 profession text not null check (char_length(btrim(profession)) between 2 and 120 and profession !~ '[[:cntrl:]]'),
 area text not null check (char_length(btrim(area)) between 2 and 100 and area !~ '[[:cntrl:]]'),
 created_at timestamptz not null default now(),
 status text not null default 'new' check (status in ('new','review','closed'))
);
create unique index regisa_one_request_per_profession on public.regisa_profile_requests(user_id,lower(btrim(profession)),lower(btrim(area)));
alter table public.regisa_profile_requests enable row level security;
revoke all on public.regisa_profile_requests from public,anon,authenticated;
grant insert (profession,area),select,update (status) on public.regisa_profile_requests to authenticated;
create policy request_profile on public.regisa_profile_requests for insert to authenticated with check (auth.uid()=user_id and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and status='new');
create policy read_profile_request on public.regisa_profile_requests for select to authenticated using (user_id=auth.uid() or regisa_private.is_staff());
create policy review_profile_request on public.regisa_profile_requests for update to authenticated using (regisa_private.is_staff()) with check (regisa_private.is_staff());
insert into public.regisa_profile_catalog(target,discipline,title,kind,core_target,intake_open)
select v.code,c.discipline,v.label,'specialty',c.target,false from (values
('nursing_assistant','Auxiliar de enfermería','core'),
('home_caregiver','Cuidador domiciliario','core'),
('therapeutic_companion','Acompañante terapéutico (AT)','core'),
('sports_paramedic','Paramédico deportivo','core'),
('tactical_medicine','Medicina táctica','core'),
('emergency_radio','Radioperador de emergencias','core'),
('pharmacy_assistant','Auxiliar de farmacia','core'),
('emergency_technician','Técnico en emergencias médicas (TEM)','core'),
('first_aid_instructor','Instructor de primeros auxilios','core_education'),
('cpr_instructor','Instructor de RCP y DEA','core_education'),
('forensic_assistant','Auxiliar forense','core_forensics'),
('forensic_expert','Perito en criminalística','core_forensics'),
('safety_technician','Técnico en seguridad e higiene','core_security'),
('sports_trainer','Entrenador deportivo','core_sports')
) v(code,label,base) join public.regisa_profile_catalog c on c.target=v.base and c.kind='core';
