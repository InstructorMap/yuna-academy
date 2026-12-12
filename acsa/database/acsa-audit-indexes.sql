create index if not exists acsa_calendar_course_idx on public.acsa_calendar(course_id);
create index if not exists acsa_certificates_issuer_idx on public.acsa_certificates(issued_by);
create index if not exists acsa_materials_unit_idx on public.acsa_course_materials(course_id,unit);
create index if not exists acsa_enrollments_course_idx on public.acsa_enrollments(course_id);
create index if not exists acsa_instructors_course_idx on public.acsa_instructor_assignments(course_id);
create index if not exists acsa_payments_order_idx on public.acsa_payment_events(order_id);
create index if not exists acsa_attempts_enrollment_idx on public.acsa_practice_attempts(user_id,course_id);
create index if not exists acsa_goals_unit_idx on public.acsa_tutor_goals(course_id,unit);
