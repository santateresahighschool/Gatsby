-- Cron and integrity audit test (migration 20270103100000_cron_integrity). Always rolls back; run as postgres.
\set ON_ERROR_STOP on
begin;

do $$
begin
  if (select count(*) from cron.job where command ilike '%enqueue_reminders%') <> 1 then
    raise exception 'enqueue_reminders must be scheduled exactly once, found %', (select count(*) from cron.job where command ilike '%enqueue_reminders%');
  end if;
  if (select schedule from cron.job where jobname = 'enqueue-reminders') <> '*/5 * * * *' then raise exception 'enqueue-reminders schedule'; end if;
  if (select count(*) from (select command from cron.job group by command having count(*) > 1) d) > 0 then raise exception 'a cron command is scheduled twice'; end if;
end $$;

do $$
begin
  if pg_get_functiondef('public._paper_month(uuid, timestamptz)'::regprocedure) ilike '%America/Los_Angeles%' then
    raise exception '_paper_month still carries the dead Los Angeles fallback';
  end if;
end $$;

-- grades 9 to 12 only
do $$
declare v_s uuid; g integer;
begin
  insert into public.schools (slug, name) values ('int-' || substr(md5(random()::text), 1, 8), 'Int') returning id into v_s;
  foreach g in array array[1, 8, 13] loop
    begin
      insert into public.people (school_id, email, full_name, role, grade) values (v_s, 'g' || g || '@int.invalid', 'G', 'student', g);
      raise exception 'grade % was accepted', g;
    exception when check_violation then null; end;
  end loop;
  foreach g in array array[9, 12] loop
    insert into public.people (school_id, email, full_name, role, grade) values (v_s, 'ok' || g || '@int.invalid', 'G', 'student', g);
  end loop;
end $$;

-- my_shift_outcomes: a login that holds a person in two schools sees only the active school's shifts
do $$
declare
  v_a uuid; v_b uuid; v_u uuid := gen_random_uuid(); v_pa uuid; v_pb uuid; v_t uuid; n integer;
  v_e uuid; v_sh uuid;
begin
  insert into public.schools (slug, name) values ('int-a-' || substr(md5(random()::text), 1, 8), 'A') returning id into v_a;
  insert into public.schools (slug, name) values ('int-b-' || substr(md5(random()::text), 1, 8), 'B') returning id into v_b;
  insert into auth.users (id, aud, role, email) values (v_u, 'authenticated', 'authenticated', 'multi@int.invalid');
  insert into public.people (school_id, email, full_name, role, grade) values (v_a, 'multi@int.invalid', 'M', 'student', 10) returning id into v_pa;
  insert into public.people (school_id, email, full_name, role, grade) values (v_b, 'multi@int.invalid', 'M', 'student', 10) returning id into v_pb;
  insert into public.people (school_id, email, full_name, role) values (v_b, 'tb@int.invalid', 'T', 'staff') returning id into v_t;
  -- a signup in school B for the person row of school B, while the login's active row is school A
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by) values (v_b, 'EB', 'Gym', 'fixed', 1, v_t) returning id into v_e;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity) values (v_e, v_b, now() - interval '3 hours', now() - interval '2 hours', 5) returning id into v_sh;
  insert into public.signups (shift_id, person_id, slot) values (v_sh, v_pb, 'confirmed');
  update public.people set auth_user_id = v_u where id = v_pa;
  -- the other row of the same login reaches the view as school A's person pointing at school B's shift (a stale link)
  update public.signups set person_id = v_pa where shift_id = v_sh;
  perform set_config('request.jwt.claims', json_build_object('sub', v_u)::text, true);
  set local role authenticated;
  select count(*) into n from public.my_shift_outcomes;
  reset role;
  if n <> 0 then raise exception 'my_shift_outcomes leaked % row(s) from another school', n; end if;
end $$;

select 'cron_integrity: ok';
rollback;
