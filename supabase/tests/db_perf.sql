-- Database performance audit test (migration 20270102100000_db_perf). Always rolls back; run as postgres:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/db_perf.sql
-- Any failed assertion raises, so the script ends with an error.
\set ON_ERROR_STOP on
begin;

-- every policy evaluates its helpers once per statement
do $$
declare v text;
begin
  select string_agg(tablename || '.' || policyname, ', ') into v from pg_policies
   where schemaname = 'public'
     and (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~
         '(?<!SELECT )\m(current_school_id|current_person_id|is_teacher|is_admin|is_console)\(\)|(?<!SELECT )\mauth\.uid\(\)';
  if v is not null then raise exception 'bare helper call in policy: %', v; end if;
end $$;

-- the indexes the audit found missing
do $$
declare v text; k text[];
begin
  foreach k slice 1 in array array[
    array['hours_requests', '(school_id)'], array['hours_entries', '(school_id)'], array['signups', '(shift_id)'],
    array['signups', '(school_id)'], array['sessions', '(school_id)'], array['outbound_messages', '(signup_id)'],
    array['sessions', 'WHERE (checked_out_at IS NULL)']] loop
    if not exists (select 1 from pg_indexes where schemaname = 'public' and tablename = k[1] and indexdef like '%' || k[2] || '%') then
      raise exception 'missing index on % %', k[1], k[2];
    end if;
  end loop;
end $$;

-- fixtures: one school, a teacher, a student, an event with a shift
create temp table fx (k text primary key, v uuid not null);
grant all on fx to public;
do $$
declare v_s uuid; v_t uuid; v_p uuid; v_e uuid; v_sh uuid; v_g uuid; v_today date := (now() at time zone 'America/Los_Angeles')::date;
begin
  insert into public.schools (slug, name) values ('perf-' || substr(md5(random()::text), 1, 8), 'Perf') returning id into v_s;
  insert into auth.users (id, aud, role, email) values (gen_random_uuid(), 'authenticated', 'authenticated', 'pt@perf.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, grade)
    values (v_s, (select id from auth.users where email = 'pt@perf.invalid'), 'pt@perf.invalid', 'Perf T', 'staff', null) returning id into v_t;
  insert into public.people (school_id, email, full_name, role, grade) values (v_s, 'ps@perf.invalid', 'Perf S', 'student', 10) returning id into v_p;
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_s, 'T', v_today - 100, v_today + 80);
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by) values (v_s, 'E', 'Gym', 'fixed', 2, v_t) returning id into v_e;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity) values (v_e, v_s, now() - interval '2 hours', now() - interval '1 hour', 5) returning id into v_sh;
  insert into public.signups (shift_id, person_id, slot) values (v_sh, v_p, 'confirmed') returning id into v_g;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method) values (v_g, v_sh, v_p, now() - interval '110 minutes', 'teacher');
  insert into fx values ('s', v_s), ('t', v_t), ('p', v_p), ('sh', v_sh), ('g', v_g);
end $$;

-- the denormalised school_id is filled by the trigger and follows the shift, not the caller
do $$
declare v_s uuid := (select v from fx where k = 's'); v_other uuid;
begin
  if (select school_id from public.signups where id = (select v from fx where k = 'g')) is distinct from v_s then raise exception 'signups.school_id not set'; end if;
  if (select school_id from public.sessions where signup_id = (select v from fx where k = 'g')) is distinct from v_s then raise exception 'sessions.school_id not set'; end if;
  insert into public.schools (slug, name) values ('perf-o-' || substr(md5(random()::text), 1, 8), 'Other') returning id into v_other;
  update public.signups set school_id = v_other where id = (select v from fx where k = 'g');
  if (select school_id from public.signups where id = (select v from fx where k = 'g')) <> v_s then raise exception 'signups.school_id drifted'; end if;
end $$;

-- canvas_resync enqueues only assignments whose inputs changed
do $$
declare v_s uuid := (select v from fx where k = 's'); v_t uuid := (select v from fx where k = 't'); v_a uuid; n integer;
begin
  perform public.canvas_resync(); -- settle whatever the seed holds, so the counts below are ours
  insert into public.canvas_assignments (school_id, term_id, canvas_course_id, name, hours_goal)
    values (v_s, (select id from public.terms where school_id = v_s), 1, 'Hours', 40) returning id into v_a;
  n := public.canvas_resync();
  if n <> 1 then raise exception 'first resync should enqueue the new assignment, got %', n; end if;
  n := public.canvas_resync();
  if n <> 0 then raise exception 'unchanged resync should enqueue nothing, got %', n; end if;
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
    values (v_s, (select v from fx where k = 'p'), 'manual', 3, 'seed', v_t);
  n := public.canvas_resync();
  if n <> 1 then raise exception 'changed hours should enqueue once, got %', n; end if;
  n := public.canvas_resync();
  if n <> 0 then raise exception 'resync after a resync should enqueue nothing, got %', n; end if;
end $$;

select 'db_perf: ok';
rollback;
