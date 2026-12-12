
create table public.acsa_admins(user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
create table public.acsa_instructor_assignments(user_id uuid not null references public.acsa_students(user_id) on delete cascade,course_id text not null references public.acsa_courses(id),active boolean not null default true,primary key(user_id,course_id));
create table public.acsa_course_units(course_id text not null references public.acsa_courses(id),unit integer not null check(unit between 1 and 100),title text not null check(char_length(title) between 1 and 200),objective text not null default '' check(char_length(objective)<=2000),primary key(course_id,unit));
create table public.acsa_course_materials(id uuid primary key default gen_random_uuid(),course_id text not null,unit integer not null,title text not null check(char_length(title) between 1 and 200),kind text not null check(kind in ('pdf','video','link')),file_path text unique,external_url text,published boolean not null default false,created_at timestamptz not null default now(),foreign key(course_id,unit) references public.acsa_course_units(course_id,unit),check((file_path is not null and external_url is null and kind='pdf' and file_path ~ '^[a-z0-9-]+/[0-9]+/[a-f0-9-]+\.pdf$' and split_part(file_path,'/',1)=course_id and split_part(file_path,'/',2)=unit::text) or (file_path is null and external_url ~ '^https://[^[:space:]]+$' and char_length(external_url)<=2000)));
create table public.acsa_calendar(id uuid primary key default gen_random_uuid(),course_id text not null references public.acsa_courses(id),title text not null check(char_length(title) between 1 and 200),starts_at timestamptz not null,description text not null default '' check(char_length(description)<=2000),published boolean not null default false);
alter table public.acsa_admins enable row level security; revoke all on public.acsa_admins from public,anon,authenticated; grant select on public.acsa_admins to authenticated; grant all on public.acsa_admins to service_role;
alter table public.acsa_instructor_assignments enable row level security; revoke all on public.acsa_instructor_assignments from public,anon,authenticated; grant select on public.acsa_instructor_assignments to authenticated; grant all on public.acsa_instructor_assignments to service_role;
alter table public.acsa_course_units enable row level security; revoke all on public.acsa_course_units from public,anon,authenticated; grant select on public.acsa_course_units to authenticated; grant all on public.acsa_course_units to service_role;
alter table public.acsa_course_materials enable row level security; revoke all on public.acsa_course_materials from public,anon,authenticated; grant select on public.acsa_course_materials to authenticated; grant all on public.acsa_course_materials to service_role;
alter table public.acsa_calendar enable row level security; revoke all on public.acsa_calendar from public,anon,authenticated; grant select on public.acsa_calendar to authenticated; grant all on public.acsa_calendar to service_role;
create policy acsa_admin_own on public.acsa_admins for select to authenticated using(user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy acsa_instructor_read on public.acsa_instructor_assignments for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and user_id=(select auth.uid())));
grant insert(user_id,course_id,active),update(active) on public.acsa_instructor_assignments to authenticated;
create policy acsa_instructor_add on public.acsa_instructor_assignments for insert to authenticated with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_instructor_change on public.acsa_instructor_assignments for update to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))) with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
grant update(status) on public.acsa_enrollments to authenticated;
create policy acsa_admin_enrollment_change on public.acsa_enrollments for update to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))) with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_staff_enrollment_read on public.acsa_enrollments for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_instructor_assignments i where i.user_id=(select auth.uid()) and i.course_id=acsa_enrollments.course_id and i.active)));
create policy acsa_admin_students_read on public.acsa_students for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_staff_progress_read on public.acsa_student_progress for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_instructor_assignments i where i.user_id=(select auth.uid()) and i.course_id=acsa_student_progress.course_id and i.active)));
create policy acsa_staff_attempt_read on public.acsa_practice_attempts for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_instructor_assignments i where i.user_id=(select auth.uid()) and i.course_id=acsa_practice_attempts.course_id and i.active)));
create policy acsa_admin_course_read on public.acsa_courses for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
grant update(title,hours,published) on public.acsa_courses to authenticated;
create policy acsa_admin_course_change on public.acsa_courses for update to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))) with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
grant update(title,objective) on public.acsa_course_units to authenticated;
create policy acsa_unit_read on public.acsa_course_units for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and (exists(select 1 from public.acsa_enrollments e where e.user_id=(select auth.uid()) and e.course_id=acsa_course_units.course_id and e.status='active') or exists(select 1 from public.acsa_instructor_assignments i where i.user_id=(select auth.uid()) and i.course_id=acsa_course_units.course_id and i.active))));
create policy acsa_unit_change on public.acsa_course_units for update to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))) with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
grant insert(course_id,unit,title,kind,file_path,external_url,published),update(title,published) on public.acsa_course_materials to authenticated;
create policy acsa_material_read on public.acsa_course_materials for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and published and (exists(select 1 from public.acsa_enrollments e where e.user_id=(select auth.uid()) and e.course_id=acsa_course_materials.course_id and e.status='active') or exists(select 1 from public.acsa_instructor_assignments i where i.user_id=(select auth.uid()) and i.course_id=acsa_course_materials.course_id and i.active))));
create policy acsa_material_add on public.acsa_course_materials for insert to authenticated with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_material_change on public.acsa_course_materials for update to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))) with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
grant insert(course_id,title,starts_at,description,published),update(title,starts_at,description,published) on public.acsa_calendar to authenticated;
create policy acsa_calendar_read on public.acsa_calendar for select to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and published and (exists(select 1 from public.acsa_enrollments e where e.user_id=(select auth.uid()) and e.course_id=acsa_calendar.course_id and e.status='active') or exists(select 1 from public.acsa_instructor_assignments i where i.user_id=(select auth.uid()) and i.course_id=acsa_calendar.course_id and i.active))));
create policy acsa_calendar_add on public.acsa_calendar for insert to authenticated with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
create policy acsa_calendar_change on public.acsa_calendar for update to authenticated using((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid())))) with check((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('acsa-private-pdf','acsa-private-pdf',false,20971520,array['application/pdf']);
create policy acsa_pdf_upload on storage.objects for insert to authenticated with check(bucket_id='acsa-private-pdf' and (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) and name ~ '^[a-z0-9-]+/[0-9]+/[a-f0-9-]+\.pdf$');
create policy acsa_pdf_read on storage.objects for select to authenticated using(bucket_id='acsa-private-pdf' and ((not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))) or (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_course_materials m where m.file_path=storage.objects.name and m.published))));
create policy acsa_pdf_cleanup on storage.objects for delete to authenticated using(bucket_id='acsa-private-pdf' and (not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from public.acsa_admins a where a.user_id=(select auth.uid()))));
insert into public.acsa_course_units(course_id,unit,title,objective) values
('paramedico',1,'Introducción, legislación, ética y bioseguridad','Distinguir el alcance del rol, aplicar precauciones y documentar con respeto.'),
('paramedico',2,'Anatomía, fisiología y fisiopatología','Localizar estructuras y explicar mecanismos de homeostasis y lesión.'),
('paramedico',3,'Evaluación clínica y razonamiento prehospitalario','Jerarquizar amenazas, recoger antecedentes y reevaluar.'),
('paramedico',4,'Soporte vital básico, vía aérea y oxigenación','Demostrar SVB, uso seguro de DEA y habilidades básicas en maniquí.'),
('paramedico',5,'Emergencias cardiovasculares y electrocardiografía','Relacionar ECG y signos de deterioro sin asumir diagnósticos por un hallazgo.'),
('paramedico',6,'Emergencias médicas','Integrar datos en cuadros respiratorios, neurológicos, metabólicos y toxicológicos.'),
('paramedico',7,'Trauma y atención del politraumatizado','Priorizar amenazas, controlar sangrado en práctica y coordinar traslado.'),
('paramedico',8,'Farmacología y soporte vital avanzado','Explicar seguridad farmacológica y roles de SVA dentro del alcance autorizado.'),
('paramedico',9,'Emergencias pediátricas, neonatales y obstétricas','Reconocer diferencias por edad y signos de alarma materna y neonatal.'),
('paramedico',10,'Rescate, incidentes múltiples y desastres','Coordinar acceso seguro, clasificación y recursos en ejercicios.'),
('paramedico',11,'Comunicaciones, despacho y transporte sanitario','Confirmar comunicaciones, despachar recursos ficticios y realizar entrega estructurada.'),
('paramedico',12,'Integración clínica y evaluación final','Resolver escenarios integradores, fundamentar acciones y demostrar competencias observables.'),
('pru',1,'Seguridad y activación','Identificar riesgos y comunicar ubicación.'),
('pru',2,'Evaluación inicial y primeros auxilios','Reconocer signos de alarma y pedir asistencia.'),
('pru',3,'RCP, DEA y hemorragias','Demostrar RCP y control de sangrado en maniquí.'),
('pru',4,'Integración y entrega','Comunicar hallazgos y límites del rol.'),
('tecc',1,'Marco civil y seguridad sanitaria','Distinguir TECC de TCCC y límites de acceso.'),
('tecc',2,'Valoración y trauma','Priorizar amenazas vitales y reevaluar.'),
('tecc',3,'Hemorragia y soporte básico','Practicar atención básica según competencia.'),
('tecc',4,'Coordinación e integración','Comunicar y coordinar continuidad asistencial.'),
('roe',1,'Fundamentos de telecomunicaciones','Describir señales, redes y propagación.'),
('roe',2,'Equipos y antenas','Comprobar equipo en laboratorio sin transmisión real.'),
('roe',3,'Alfabeto fonético y lenguaje claro','Deletrear y confirmar información.'),
('roe',4,'Disciplina radiofónica','Aplicar lectura de retorno y registro.'),
('roe',5,'Recepción de llamadas','Obtener ubicación y contacto.'),
('roe',6,'Interrogatorio y clasificación','Clasificar según protocolo de ejercicio.'),
('roe',7,'Despacho y geolocalización','Asignar recurso ficticio y confirmar.'),
('roe',8,'Coordinación interinstitucional','Identificar roles y escalamiento.'),
('roe',9,'Regulación e instrucciones prearribo','Distinguir alcance de operador y regulador.'),
('roe',10,'Comunicaciones en catástrofes','Actualizar necesidades y disponibilidad.'),
('roe',11,'Sistemas digitales, GPS y PTT','Reconocer fallas y alternativas.'),
('roe',12,'Integración operativa','Resolver recepción, despacho y seguimiento ficticios.'),
('deportivo',1,'Plan sanitario deportivo','Planificar cobertura, acceso y recursos.'),
('deportivo',2,'Emergencias cardiovasculares y respiratorias','Reconocer colapso y aplicar SVB supervisado.'),
('deportivo',3,'Trauma y conmoción','Reconocer alarma y coordinar retiro seguro.'),
('deportivo',4,'Calor, ambiente y simulación','Reconocer deterioro y coordinar atención.'),
('rcp',1,'Reconocimiento y activación','Reconocer paro y pedir ayuda.'),
('rcp',2,'RCP y DEA','Demostrar técnica en maniquí.'),
('rcp',3,'Primeros auxilios','Reconocer signos de alarma.'),
('trauma',1,'Valoración del trauma','Priorizar amenazas.'),
('trauma',2,'Hemorragia y shock','Reconocer deterioro y aplicar habilidades autorizadas.'),
('trauma',3,'Integración y transporte','Coordinar continuidad y reevaluación.'),
('sva',1,'ECG y deterioro','Interpretar ritmos en contexto.'),
('sva',2,'Reanimación avanzada','Coordinar roles y algoritmos en simulación.'),
('sva',3,'Seguridad farmacológica','Verificar dosis y concentración con protocolo.'),
('imv',1,'Organización y seguridad','Reconocer funciones y riesgos.'),
('imv',2,'Clasificación y reevaluación','Aplicar instrumento local en simulación.'),
('imv',3,'Recursos y simulacro','Coordinar recursos ficticios.'),
('rescate',1,'Seguridad y roles','Distinguir rescate técnico y atención sanitaria.'),
('rescate',2,'Atención coordinada','Priorizar amenazas con acceso autorizado.'),
('rescate',3,'Integración','Comunicar y entregar paciente simulado.'),
('pediatria',1,'Valoración pediátrica','Reconocer deterioro según edad.'),
('pediatria',2,'Reanimación y soporte','Diferenciar algoritmos y practicar en maniquí.'),
('pediatria',3,'Casos integrados','Reevaluar y comunicar hallazgos.'),
('obstetricia',1,'Alarmas maternas','Reconocer signos de deterioro.'),
('obstetricia',2,'Parto no previsto y continuidad','Coordinar asistencia materna y neonatal.'),
('obstetricia',3,'Evaluación','Integrar comunicación y reevaluación.'),
('geriatria',1,'Valoración y fragilidad','Comparar estado basal y cambios.'),
('geriatria',2,'Caídas y medicación','Reconocer riesgos y comunicar antecedentes.'),
('geriatria',3,'Integración','Resolver caso con reevaluación.'),
('pap',1,'Principios y seguridad','Reconocer necesidades sin forzar relatos.'),
('pap',2,'Escucha y conexión','Ofrecer apoyo y derivar cuando corresponda.'),
('pap',3,'Evaluación','Identificar límites y riesgos.'),
('ciencias',1,'Anatomía e histología','Distinguir órganos, tejidos y relaciones.'),
('ciencias',2,'Fisiología y fisiopatología','Explicar homeostasis y mecanismos.'),
('ciencias',3,'Terminología y farmacología','Interpretar términos y conceptos de seguridad.'),
('instructor',1,'Diseño y objetivos','Formular competencias observables.'),
('instructor',2,'Simulación y debriefing','Facilitar práctica y devolución.'),
('instructor',3,'Microenseñanza','Demostrar planificación y retroalimentación.');
