-- ACSA D2: private attendance, supervised learning evidence and immutable GDA supplement.
-- No records for students are created by this migration; existing GDA eligibility is unchanged.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
create table acsa_internal.acsa_academic_sessions(
 id uuid primary key default gen_random_uuid(),course_id text not null references public.acsa_courses(id),unit integer,
 calendar_id uuid unique references public.acsa_calendar(id) on delete set null,
 title text not null check(length(trim(title)) between 1 and 180),modality text not null check(modality in ('onsite','remote')),
 category text not null check(category in ('theory','practice','simulation')),
 starts_at timestamptz not null,ends_at timestamptz not null,planned_minutes integer not null check(planned_minutes between 1 and 720),
 state text not null default 'scheduled' check(state in ('scheduled','closed','cancelled')),created_by uuid not null,created_at timestamptz not null default now(),
 foreign key(course_id,unit) references public.acsa_course_units(course_id,unit),
 check(ends_at>starts_at and planned_minutes=floor(extract(epoch from ends_at-starts_at)/60)::integer)
);
create table acsa_internal.acsa_academic_session_qr(
 session_id uuid primary key references acsa_internal.acsa_academic_sessions(id),token_hash text not null unique,expires_at timestamptz not null,issued_by uuid not null
);
create table acsa_internal.acsa_attendance(
 session_id uuid not null references acsa_internal.acsa_academic_sessions(id),user_id uuid not null references auth.users(id),
 state text not null check(state in ('pending','present','absent','excused')),
 source text not null check(source in ('qr','manual')),checked_in_at timestamptz,
 credited_minutes integer not null default 0 check(credited_minutes between 0 and 720),
 reviewed_by uuid,reviewed_at timestamptz,reason text not null default '',
 primary key(session_id,user_id),
 check((state='present' and credited_minutes>0 and reviewed_by is not null) or (state<>'present' and credited_minutes=0)),
 check(state='pending' or (reviewed_at is not null and reviewed_by is not null and length(trim(reason)) between 3 and 500))
);
create table acsa_internal.acsa_competency_evidence(
 user_id uuid not null references auth.users(id),course_id text not null,unit integer not null,
 state text not null check(state in ('achieved','needs_review')),evidence text not null check(length(trim(evidence)) between 3 and 2000),reviewed_by uuid not null,reviewed_at timestamptz not null default now(),
 primary key(user_id,course_id,unit),foreign key(course_id,unit) references public.acsa_course_units(course_id,unit)
);
create table acsa_internal.acsa_trajectory_audit(
 id bigint generated always as identity primary key,course_id text not null,session_id uuid,user_id uuid,operation text not null,
 actor uuid not null,previous jsonb,new_value jsonb,created_at timestamptz not null default now()
);
create table acsa_internal.acsa_gda_trajectory_snapshots(
 package_id uuid primary key references public.acsa_gda_packages(id),evidence jsonb not null,captured_at timestamptz not null default now()
);
alter table acsa_internal.acsa_academic_sessions enable row level security;
alter table acsa_internal.acsa_academic_session_qr enable row level security;
alter table acsa_internal.acsa_attendance enable row level security;
alter table acsa_internal.acsa_competency_evidence enable row level security;
alter table acsa_internal.acsa_trajectory_audit enable row level security;
alter table acsa_internal.acsa_gda_trajectory_snapshots enable row level security;
revoke all on acsa_internal.acsa_academic_sessions,acsa_internal.acsa_academic_session_qr,acsa_internal.acsa_attendance,acsa_internal.acsa_competency_evidence,acsa_internal.acsa_trajectory_audit,acsa_internal.acsa_gda_trajectory_snapshots from public,anon,authenticated,service_role;
create index acsa_trajectory_sessions_course_idx on acsa_internal.acsa_academic_sessions(course_id,starts_at);
create index acsa_trajectory_attendance_user_idx on acsa_internal.acsa_attendance(user_id,session_id);
create index acsa_trajectory_audit_course_idx on acsa_internal.acsa_trajectory_audit(course_id,created_at desc);
create function acsa_internal.acsa_trajectory_actor()
returns uuid language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from auth.users a where a.id=u and a.email_confirmed_at is not null) then raise exception 'verified_account_required';end if;
 return u;
end $$;
create function acsa_internal.acsa_trajectory_manager(u uuid)
returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.acsa_admins where user_id=u) or exists(select 1 from public.acsa_staff_roles where user_id=u and role='director' and active)
$$;
create function acsa_internal.acsa_trajectory_staff(u uuid,c text)
returns boolean language sql stable security definer set search_path='' as $$
select acsa_internal.acsa_trajectory_manager(u) or exists(select 1 from public.acsa_instructor_assignments where user_id=u and course_id=c and active)
$$;
create function acsa_internal.acsa_trajectory_member(u uuid,c text)
returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.acsa_enrollments where user_id=u and course_id=c and status in ('active','completed','suspended'))
$$;
revoke all on function acsa_internal.acsa_trajectory_actor(),acsa_internal.acsa_trajectory_manager(uuid),acsa_internal.acsa_trajectory_staff(uuid,text),acsa_internal.acsa_trajectory_member(uuid,text) from public,anon,authenticated;
create function public.acsa_trajectory_courses()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();
begin
 return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'hours',c.hours,'staff',acsa_internal.acsa_trajectory_staff(u,c.id),'member',acsa_internal.acsa_trajectory_member(u,c.id)) order by c.title)
 from public.acsa_courses c where acsa_internal.acsa_trajectory_staff(u,c.id) or acsa_internal.acsa_trajectory_member(u,c.id)),'[]'::jsonb);
end $$;
create function public.acsa_trajectory_create(p_course text,p_unit integer,p_title text,p_modality text,p_category text,p_start timestamptz,p_end timestamptz,p_calendar uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();s acsa_internal.acsa_academic_sessions%rowtype; mins integer;
begin
 if not acsa_internal.acsa_trajectory_staff(u,p_course) then raise exception 'forbidden';end if;
 if p_start is null or p_end is null or p_title is null or length(trim(p_title)) not between 1 and 180 or p_modality not in ('onsite','remote') or p_category not in ('theory','practice','simulation') then raise exception 'invalid_session';end if;
 mins:=floor(extract(epoch from p_end-p_start)/60)::integer;
 if mins not between 1 and 720 then raise exception 'invalid_duration';end if;
 if p_unit is not null and not exists(select 1 from public.acsa_course_units where course_id=p_course and unit=p_unit and not archived) then raise exception 'invalid_unit';end if;
 if p_calendar is not null and not exists(select 1 from public.acsa_calendar where id=p_calendar and course_id=p_course and starts_at=p_start) then raise exception 'calendar_mismatch';end if;
 insert into acsa_internal.acsa_academic_sessions(course_id,unit,calendar_id,title,modality,category,starts_at,ends_at,planned_minutes,created_by)
 values(p_course,p_unit,p_calendar,trim(p_title),p_modality,p_category,p_start,p_end,mins,u) returning * into s;
 insert into acsa_internal.acsa_trajectory_audit(course_id,session_id,operation,actor,new_value) values(p_course,s.id,'session_created',u,to_jsonb(s));
 return s.id;
end $$;
create function public.acsa_trajectory_qr(p_session uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();s acsa_internal.acsa_academic_sessions%rowtype;t uuid:=gen_random_uuid(); deadline timestamptz;
begin
 select * into s from acsa_internal.acsa_academic_sessions where id=p_session for update;
 if not found or not acsa_internal.acsa_trajectory_staff(u,s.course_id) then raise exception 'forbidden';end if;
 if s.state<>'scheduled' or s.modality<>'onsite' or now()<s.starts_at-interval '30 minutes' or now()>=s.ends_at+interval '30 minutes' then raise exception 'qr_outside_session';end if;
 deadline:=least(now()+interval '5 minutes',s.ends_at+interval '30 minutes');
 insert into acsa_internal.acsa_academic_session_qr(session_id,token_hash,expires_at,issued_by) values(s.id,encode(sha256(convert_to(t::text,'UTF8')),'hex'),deadline,u)
 on conflict(session_id) do update set token_hash=excluded.token_hash,expires_at=excluded.expires_at,issued_by=excluded.issued_by;
 return jsonb_build_object('token',t,'expires_at',deadline);
end $$;
create function public.acsa_trajectory_checkin(p_token uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();s acsa_internal.acsa_academic_sessions%rowtype; a acsa_internal.acsa_attendance%rowtype;
begin
 select ss.* into s from acsa_internal.acsa_academic_session_qr q join acsa_internal.acsa_academic_sessions ss on ss.id=q.session_id
 where q.token_hash=encode(sha256(convert_to(p_token::text,'UTF8')),'hex') and q.expires_at>now() for update of ss;
 if not found or s.state<>'scheduled' or s.modality<>'onsite' or now()<s.starts_at-interval '30 minutes' or now()>=s.ends_at+interval '30 minutes' then raise exception 'qr_invalid_or_expired';end if;
 if not exists(select 1 from acsa_internal.acsa_academic_session_qr where session_id=s.id and token_hash=encode(sha256(convert_to(p_token::text,'UTF8')),'hex') and expires_at>clock_timestamp()) then raise exception 'qr_invalid_or_expired';end if;
 if not exists(select 1 from public.acsa_enrollments where user_id=u and course_id=s.course_id and status='active') then raise exception 'active_enrollment_required';end if;
 if acsa_internal.acsa_trajectory_staff(u,s.course_id) then raise exception 'staff_cannot_self_checkin';end if;
 insert into acsa_internal.acsa_attendance(session_id,user_id,state,source,checked_in_at) values(s.id,u,'pending','qr',now()) on conflict(session_id,user_id) do nothing returning * into a;
 if found then insert into acsa_internal.acsa_trajectory_audit(course_id,session_id,user_id,operation,actor,new_value) values(s.course_id,s.id,u,'checkin_requested',u,jsonb_build_object('state','pending'));
 else select * into a from acsa_internal.acsa_attendance where session_id=s.id and user_id=u;end if;
 return jsonb_build_object('title',s.title,'state',a.state,'credited_minutes',a.credited_minutes);
end $$;
create function public.acsa_trajectory_mark(p_session uuid,p_user uuid,p_state text,p_minutes integer,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();s acsa_internal.acsa_academic_sessions%rowtype;a acsa_internal.acsa_attendance%rowtype;b acsa_internal.acsa_attendance%rowtype;
begin
 select * into s from acsa_internal.acsa_academic_sessions where id=p_session for update;
 if not found or not acsa_internal.acsa_trajectory_staff(u,s.course_id) or p_user=u then raise exception 'forbidden';end if;
 if s.state='cancelled' or (s.state='closed' and not acsa_internal.acsa_trajectory_manager(u)) or now()<s.ends_at then raise exception 'session_not_reviewable';end if;
 if not acsa_internal.acsa_trajectory_member(p_user,s.course_id) then raise exception 'enrollment_required';end if;
 if p_state is null or p_state not in ('present','absent','excused') or p_minutes is null or p_minutes<0 or p_minutes>s.planned_minutes or (p_state='present' and p_minutes=0) or (p_state<>'present' and p_minutes<>0) or coalesce(length(trim(p_reason)),0) not between 3 and 500 then raise exception 'invalid_attendance';end if;
 -- Prevent simultaneous double credit across overlapping sessions for the same person.
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,422037));
 if p_state='present' and exists(select 1 from acsa_internal.acsa_attendance z join acsa_internal.acsa_academic_sessions x on x.id=z.session_id where z.user_id=p_user and z.state='present' and x.id<>s.id and x.starts_at<s.ends_at and x.ends_at>s.starts_at) then raise exception 'overlapping_credited_session';end if;
 select * into a from acsa_internal.acsa_attendance where session_id=s.id and user_id=p_user;
 insert into acsa_internal.acsa_attendance(session_id,user_id,state,source,credited_minutes,reviewed_by,reviewed_at,reason) values(s.id,p_user,p_state,'manual',p_minutes,u,now(),trim(p_reason))
 on conflict(session_id,user_id) do update set state=excluded.state,credited_minutes=excluded.credited_minutes,reviewed_by=u,reviewed_at=now(),reason=excluded.reason returning * into b;
 insert into acsa_internal.acsa_trajectory_audit(course_id,session_id,user_id,operation,actor,previous,new_value) values(s.course_id,s.id,p_user,'attendance_reviewed',u,to_jsonb(a),to_jsonb(b));
 return jsonb_build_object('state',b.state,'credited_minutes',b.credited_minutes);
end $$;
create function public.acsa_trajectory_close(p_session uuid,p_state text)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();s acsa_internal.acsa_academic_sessions%rowtype;
begin
 select * into s from acsa_internal.acsa_academic_sessions where id=p_session for update;
 if not found or not acsa_internal.acsa_trajectory_staff(u,s.course_id) then raise exception 'forbidden';end if;
 if s.state<>'scheduled' or p_state is null or p_state not in ('closed','cancelled') then raise exception 'already_finalized';end if;
 if p_state='closed' and (now()<s.ends_at or exists(select 1 from acsa_internal.acsa_attendance where session_id=s.id and state='pending')) then raise exception 'pending_checkins_or_session_active';end if;
 if p_state='cancelled' and exists(select 1 from acsa_internal.acsa_attendance where session_id=s.id) then raise exception 'session_has_attendance';end if;
 update acsa_internal.acsa_academic_sessions set state=p_state where id=s.id;
 delete from acsa_internal.acsa_academic_session_qr where session_id=s.id;
 insert into acsa_internal.acsa_trajectory_audit(course_id,session_id,operation,actor,previous,new_value) values(s.course_id,s.id,'session_finalized',u,jsonb_build_object('state',s.state),jsonb_build_object('state',p_state));
 return true;
end $$;
create function public.acsa_trajectory_competency(p_course text,p_unit integer,p_user uuid,p_state text,p_evidence text)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();a acsa_internal.acsa_competency_evidence%rowtype;b acsa_internal.acsa_competency_evidence%rowtype;
begin
 if not acsa_internal.acsa_trajectory_staff(u,p_course) or p_user=u or not acsa_internal.acsa_trajectory_member(p_user,p_course) then raise exception 'forbidden';end if;
 if not exists(select 1 from public.acsa_course_units where course_id=p_course and unit=p_unit and not archived) or p_state not in ('achieved','needs_review') or coalesce(length(trim(p_evidence)),0) not between 3 and 2000 then raise exception 'invalid_evidence';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text||p_course||p_unit::text,422038));
 select * into a from acsa_internal.acsa_competency_evidence where user_id=p_user and course_id=p_course and unit=p_unit;
 insert into acsa_internal.acsa_competency_evidence(user_id,course_id,unit,state,evidence,reviewed_by) values(p_user,p_course,p_unit,p_state,trim(p_evidence),u)
 on conflict(user_id,course_id,unit) do update set state=excluded.state,evidence=excluded.evidence,reviewed_by=u,reviewed_at=now() returning * into b;
 insert into acsa_internal.acsa_trajectory_audit(course_id,user_id,operation,actor,previous,new_value) values(p_course,p_user,'competency_reviewed',u,to_jsonb(a),to_jsonb(b));
 return true;
end $$;
create function acsa_internal.acsa_trajectory_record(u uuid,c text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'hours',coalesce((select jsonb_object_agg(k,mins) from (select category k, sum(a.credited_minutes)::integer mins from acsa_internal.acsa_attendance a join acsa_internal.acsa_academic_sessions s on s.id=a.session_id where a.user_id=u and s.course_id=c and a.state='present' and s.state='closed' group by category) x),'{}'::jsonb),
 'attendance',coalesce((select jsonb_agg(jsonb_build_object('session_id',s.id,'title',s.title,'unit',s.unit,'starts_at',s.starts_at,'category',s.category,'modality',s.modality,'session_state',s.state,'state',a.state,'credited_minutes',a.credited_minutes,'reviewed_at',a.reviewed_at) order by s.starts_at desc) from acsa_internal.acsa_attendance a join acsa_internal.acsa_academic_sessions s on s.id=a.session_id where a.user_id=u and s.course_id=c),'[]'::jsonb),
 'competencies',coalesce((select jsonb_agg(jsonb_build_object('unit',unit,'state',state,'evidence',evidence,'reviewed_at',reviewed_at) order by unit) from acsa_internal.acsa_competency_evidence where user_id=u and course_id=c),'[]'::jsonb)
 )
$$;
revoke all on function acsa_internal.acsa_trajectory_record(uuid,text) from public,anon,authenticated;
create function public.acsa_trajectory_workspace(p_course text,p_user uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();staff boolean:=acsa_internal.acsa_trajectory_staff(u,p_course); target uuid:=coalesce(p_user,u);
begin
 if not staff and (target<>u or not acsa_internal.acsa_trajectory_member(u,p_course)) then raise exception 'forbidden';end if;
 if staff and target<>u and not acsa_internal.acsa_trajectory_member(target,p_course) then raise exception 'forbidden';end if;
 return jsonb_build_object('staff',staff,'manager',acsa_internal.acsa_trajectory_manager(u),
 'units',coalesce((select jsonb_agg(jsonb_build_object('unit',unit,'title',title) order by coalesce(display_order,unit)) from public.acsa_course_units where course_id=p_course and not archived),'[]'::jsonb),
 'calendar',case when staff then coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'starts_at',starts_at) order by starts_at desc) from (select * from public.acsa_calendar where course_id=p_course order by starts_at desc limit 100)x),'[]'::jsonb) else '[]'::jsonb end,
 'sessions',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'unit',s.unit,'title',s.title,'modality',s.modality,'category',s.category,'starts_at',s.starts_at,'ends_at',s.ends_at,'planned_minutes',s.planned_minutes,'state',s.state) order by s.starts_at desc) from (select * from acsa_internal.acsa_academic_sessions where course_id=p_course and (staff or state<>'cancelled') order by starts_at desc limit 500)s),'[]'::jsonb),
 'roster',case when staff then coalesce((select jsonb_agg(jsonb_build_object('user_id',e.user_id,'display_name',coalesce(st.display_name,'Alumno sin nombre'),'status',e.status) order by st.display_name,e.user_id) from public.acsa_enrollments e left join public.acsa_students st on st.user_id=e.user_id where e.course_id=p_course and e.status in ('active','completed','suspended')),'[]'::jsonb) else '[]'::jsonb end,
 'record',acsa_internal.acsa_trajectory_record(target,p_course),
 'gda',coalesce((select jsonb_agg(jsonb_build_object('package_id',g.id,'captured_at',v.captured_at,'evidence',v.evidence) order by v.captured_at desc) from public.acsa_gda_packages g join acsa_internal.acsa_gda_trajectory_snapshots v on g.id=v.package_id where g.user_id=target and g.course_id=p_course),'[]'::jsonb));
end $$;
create function public.acsa_trajectory_session_roster(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=acsa_internal.acsa_trajectory_actor();s acsa_internal.acsa_academic_sessions%rowtype;
begin
 select * into s from acsa_internal.acsa_academic_sessions where id=p_session;
 if not found or not acsa_internal.acsa_trajectory_staff(u,s.course_id) then raise exception 'forbidden';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',e.user_id,'display_name',coalesce(st.display_name,'Alumno sin nombre'),'enrollment_status',e.status,'state',a.state,'source',a.source,'checked_in_at',a.checked_in_at,'credited_minutes',a.credited_minutes,'reason',a.reason) order by st.display_name,e.user_id) from public.acsa_enrollments e left join public.acsa_students st on st.user_id=e.user_id left join acsa_internal.acsa_attendance a on a.session_id=s.id and a.user_id=e.user_id where e.course_id=s.course_id and e.status in ('active','completed','suspended')),'[]'::jsonb);
end $$;
revoke all on function public.acsa_trajectory_session_roster(uuid) from public,anon;
grant execute on function public.acsa_trajectory_session_roster(uuid) to authenticated;
create function acsa_internal.acsa_capture_gda_trajectory()
returns trigger language plpgsql security definer set search_path='' as $$
declare g public.acsa_gda_packages%rowtype;
begin
 select * into g from public.acsa_gda_packages where id=new.package_id;
 if not found then raise exception 'gda_package_not_found';end if;
 insert into acsa_internal.acsa_gda_trajectory_snapshots(package_id,evidence) values(new.package_id,acsa_internal.acsa_trajectory_record(g.user_id,g.course_id));
 return new;
end $$;
revoke all on function acsa_internal.acsa_capture_gda_trajectory() from public,anon,authenticated,service_role;
create trigger acsa_gda_capture_trajectory_d2 after insert on public.acsa_gda_issue_snapshots for each row execute function acsa_internal.acsa_capture_gda_trajectory();
revoke all on function public.acsa_trajectory_courses(),public.acsa_trajectory_create(text,integer,text,text,text,timestamptz,timestamptz,uuid),public.acsa_trajectory_qr(uuid),public.acsa_trajectory_checkin(uuid),public.acsa_trajectory_mark(uuid,uuid,text,integer,text),public.acsa_trajectory_close(uuid,text),public.acsa_trajectory_competency(text,integer,uuid,text,text),public.acsa_trajectory_workspace(text,uuid) from public,anon;
grant execute on function public.acsa_trajectory_courses(),public.acsa_trajectory_create(text,integer,text,text,text,timestamptz,timestamptz,uuid),public.acsa_trajectory_qr(uuid),public.acsa_trajectory_checkin(uuid),public.acsa_trajectory_mark(uuid,uuid,text,integer,text),public.acsa_trajectory_close(uuid,text),public.acsa_trajectory_competency(text,integer,uuid,text,text),public.acsa_trajectory_workspace(text,uuid) to authenticated;
commit;
