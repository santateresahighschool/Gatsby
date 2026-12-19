-- Offboarding and retention test (migration 20270106100000, ADR 0050).
-- Builds two rich schools, deletes a student, a staff member and a whole school, ages out old rows, strips import
-- plan PII and checks phone numbers are opt-in only. Every name is invented. Always rolls back. Run as postgres:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/offboarding.sql

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

select set_config('request.jwt.claim.role', 'service_role', true);

create temp table ctx (k text primary key, v text not null);
grant all on ctx to public;
create function pg_temp.c(p_k text) returns uuid language sql stable as $$ select v::uuid from ctx where k = p_k $$;
create function pg_temp.put(p_k text, p_v text) returns void language sql as $$
  insert into ctx values (p_k, p_v) on conflict (k) do update set v = excluded.v $$;

create function pg_temp.ck(p_ok boolean, p_msg text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'FAIL: %', p_msg; end if;
end $$;

-- The message of a failing statement, or null when it succeeds. The attempt is rolled back.
create function pg_temp.err(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlerrm;
end $$;

create function pg_temp.errs(p_sql text, p_expected text) returns void language plpgsql as $$
declare r text := pg_temp.err(p_sql);
begin
  perform pg_temp.ck(r is not distinct from p_expected, format('%s: got %s, want %s', p_sql, coalesce(r, 'no error'), p_expected));
end $$;

-- Same as errs, but as a signed-in role: the grant is what is under test.
create function pg_temp.errs_as(p_role text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  begin
    execute 'set local role ' || p_role;
    execute p_sql;
    r := null;
  exception when others then
    r := sqlerrm;
  end;
  reset role;
  perform pg_temp.ck(r is not distinct from p_expected, format('%s as %s: got %s, want %s', p_sql, p_role, coalesce(r, 'no error'), p_expected));
end $$;

create function pg_temp.n(p_sql text) returns bigint language plpgsql as $$
declare r bigint;
begin execute p_sql into r; return r; end $$;

-- ===================================================================== fixture

-- One rich school: staff t (admin) and t2, students s and o, s with every kind of row about them, t with every kind of
-- row they acted in. Keys are prefixed with the slug.
create function pg_temp.mk(p_slug text) returns void language plpgsql as $$
declare
  sc uuid; tm uuid; t uuid; t2 uuid; s uuid; o uuid; ev uuid; sh uuid; sh2 uuid; gs uuid; go uuid; se uuid;
  hs uuid; ho uuid; rq uuid; ra uuid; asg uuid; pb uuid; bt uuid; room uuid; dev uuid; grp uuid; ir uuid; sb uuid;
  a_s uuid := gen_random_uuid(); a_t uuid := gen_random_uuid(); a_o uuid := gen_random_uuid();
begin
  insert into public.schools (slug, name, timezone, student_domains, staff_domains, hours_goal)
  values (p_slug, 'Offboard ' || p_slug, 'America/Los_Angeles', array['students.' || p_slug || '.invalid'], array[p_slug || '.invalid'], 25)
  returning id into sc;
  insert into public.terms (school_id, name, starts_on, ends_on)
  values (sc, 'Fall', current_date - 200, current_date - 20), (sc, 'Spring', current_date - 19, current_date + 300);
  select id into tm from public.terms where school_id = sc and name = 'Spring';

  insert into auth.users (id, aud, role, email) values
    (a_s, 'authenticated', 'authenticated', 's@' || p_slug || '.invalid'),
    (a_t, 'authenticated', 'authenticated', 't@' || p_slug || '.invalid'),
    (a_o, 'authenticated', 'authenticated', 'o@' || p_slug || '.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, grade)
  values (sc, a_s, 's@' || p_slug || '.invalid', 'Stu Dent ' || p_slug, 'student', 10) returning id into s;
  insert into public.people (school_id, auth_user_id, email, full_name, role, grade)
  values (sc, a_o, 'o@' || p_slug || '.invalid', 'Other Student ' || p_slug, 'student', 11) returning id into o;
  insert into public.people (school_id, auth_user_id, email, full_name, role, is_admin)
  values (sc, a_t, 't@' || p_slug || '.invalid', 'Tea Cher ' || p_slug, 'staff', true) returning id into t;
  insert into public.people (school_id, email, full_name, role)
  values (sc, 't2@' || p_slug || '.invalid', 'Second Teacher ' || p_slug, 'staff') returning id into t2;
  perform pg_temp.put(p_slug || ':auth_s', a_s::text);
  perform pg_temp.put(p_slug || ':auth_t', a_t::text);
  perform pg_temp.put(p_slug || ':auth_o', a_o::text);

  -- phone numbers, push, code, canvas, pass
  insert into public.person_sms (person_id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version, phone_confirmed_at)
  values (s, '+14155550001', now(), 'hours_tab', 'v1', now()), (o, '+14155550002', now(), 'hours_tab', 'v1', now()),
         (t, '+14155550003', null, null, null, null);
  insert into public.sms_codes (person_id, phone, code_hash, expires_at) values (s, '+14155550001', 'x', now() + interval '10 minutes');
  insert into public.push_subscriptions (person_id, endpoint, p256dh, auth, user_agent)
  values (s, 'https://push.invalid/' || p_slug || '/s', 'k', 'a', 'Mozilla/5.0 test'), (o, 'https://push.invalid/' || p_slug || '/o', 'k', 'a', 'Mozilla/5.0 test');
  insert into public.canvas_links (person_id, school_id, canvas_user_id, matched_by)
  values (s, sc, (random() * 1e9)::bigint + 1e6, 'email');
  insert into public.pass_seeds (person_id, seed) values (s, 'seed-s-' || p_slug);
  insert into public.school_canvas (school_id, base_url, course_id, course_name, token_sealed, connected_by)
  values (sc, 'https://canvas.invalid', 1, 'Course ' || p_slug, repeat('x', 24), t);
  insert into public.school_canvas_senders (school_id, person_id, granted_by) values (sc, t2, t);

  -- events, shifts, signups (capacity 1: s is confirmed, o waits)
  insert into public.groups (school_id, name) values (sc, 'Club ' || p_slug) returning id into grp;
  insert into public.group_members (group_id, person_id, school_id) values (grp, s, sc);
  insert into public.shift_templates (school_id, name, roles, created_by) values (sc, 'Template ' || p_slug, '[]', t);
  insert into public.events (school_id, title, credit_rule, fixed_hours, created_by, group_id)
  values (sc, 'Event ' || p_slug, 'fixed', 2, t, grp) returning id into ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, closed_at, closed_by)
  values (ev, sc, now() + interval '3 days', now() + interval '3 days 2 hours', 1, null, null) returning id into sh;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, closed_at, closed_by)
  values (ev, sc, now() - interval '5 days', now() - interval '5 days' + interval '2 hours', 5, now() - interval '4 days', t) returning id into sh2;
  insert into public.signups (shift_id, person_id, slot, state) values (sh, s, 'confirmed', 'active') returning id into gs;
  insert into public.signups (shift_id, person_id, slot, state) values (sh, o, 'waitlist', 'active');
  insert into public.signups (shift_id, person_id, slot, state, review_status, reviewed_by, reviewed_at)
  values (sh2, s, 'confirmed', 'active', 'present', t, now() - interval '4 days') returning id into gs;
  insert into public.signups (shift_id, person_id, slot, state, review_status, reviewed_by, reviewed_at, overlap_override_by, overlap_override_reason)
  values (sh2, o, 'confirmed', 'active', 'present', s, now() - interval '4 days', t, 'both fine') returning id into go;
  insert into public.signups (shift_id, person_id, slot, state, removed_by, removed_at, removed_reason)
  values (sh, t2, 'waitlist', 'removed', s, now(), 'test');
  insert into public.shift_assignments (school_id, shift_id, person_id, assigned_by) values (sc, sh, s, t);
  insert into public.check_word_misses (person_id, shift_id) values (s, sh);
  update public.people set officer_by = t, officer_since = now() where id = o;
  perform pg_temp.put(p_slug || ':gs', gs::text);
  perform pg_temp.put(p_slug || ':go', go::text);
  perform pg_temp.put(p_slug || ':sh', sh::text);
  perform pg_temp.put(p_slug || ':sh2', sh2::text);
  perform pg_temp.put(p_slug || ':ev', ev::text);

  -- ledger
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, signup_id, created_by)
  values (sc, s, 'shift', 2, 'Event', gs, t) returning id into hs;
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, signup_id, created_by)
  values (sc, o, 'shift', 2, 'Event', go, s) returning id into ho;
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by, voided_at, voided_by, void_reason)
  values (sc, o, 'manual', 1, 'Mistake', t, now(), s, 'typo');
  insert into public.hours_requests (school_id, person_id, hours, description, status, reviewed_by, reviewed_at)
  values (sc, s, 1, 'Helped out', 'approved', t, now()) returning id into rq;
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, request_id, created_by)
  values (sc, s, 'request', 1, 'Helped out', rq, t);
  perform pg_temp.put(p_slug || ':hs', hs::text);
  perform pg_temp.put(p_slug || ':ho', ho::text);

  -- sessions, proposals, alerts, officer actions
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method, attention_cleared_by, attention_cleared_at)
  values (gs, sh2, s, now() - interval '5 days', now() - interval '5 days' + interval '2 hours', 'teacher', t, now()) returning id into se;
  insert into public.checkout_proposals (school_id, session_id, signup_id, person_id, leave_at, reply, status, decided_by, decided_at)
  values (sc, se, gs, s, now(), '4pm', 'applied', t, now());
  insert into public.staff_alerts (school_id, kind, person_id, shift_id, signup_id, reason, seen_by, seen_at)
  values (sc, 'dropped_late', s, sh2, gs, 'dropped late', t, now());
  insert into public.officer_actions (school_id, actor_id, action, shift_id, signup_id, person_id, reviewed_by, reviewed_at)
  values (sc, t, 'check_in', sh2, gs, s, t, now()), (sc, s, 'check_in', sh2, go, o, t, now()), (sc, t, 'check_in', sh2, go, o, t, now());
  insert into public.outbound_messages (school_id, person_id, kind, shift_id, signup_id, body, status, created_by)
  values (sc, s, 'reminder', sh2, gs, 'Gatsby: hi', 'sent', t), (sc, o, 'shift_note', sh2, go, 'Gatsby: yo', 'sent', s);

  -- batches
  insert into public.batches (id, school_id, kind, created_by, voided_at, voided_by, void_reason)
  values (gen_random_uuid(), sc, 'review', t, now(), s, 'oops') returning id into sb;
  insert into public.batch_items (batch_id, signup_id, entry_id, before) values (sb, gs, hs, '{}');
  insert into public.paper_scans (school_id, scanned_by, month, status, shift_id, batch_id) values (sc, t, current_date, 'read', sh2, sb);
  insert into public.door_scans (item_id, shift_id, actor_id, result) values (gen_random_uuid(), sh2, t, '{}');

  -- schedule history
  insert into public.schedule_batches (id, school_id, actor, kind, undone_at, undone_by)
  values (gen_random_uuid(), sc, t, 'edit', now(), t2) returning id into bt;
  insert into public.schedule_edits (batch_id, school_id, actor, shift_id, op) values (bt, sc, t, sh2, 'edit');

  -- access
  insert into public.access_grants (school_id, person_id, capability, scope_kind, granted_by) values (sc, t, 'plan', 'all', t);
  insert into public.access_grants (school_id, person_id, capability, scope_kind, granted_by, revoked_at, revoked_by, revoked_reason)
  values (sc, t2, 'review', 'all', t, now(), t, 'revoked');
  insert into public.access_log (school_id, actor_id, target_id, action) values (sc, t, t2, 'grant'), (sc, t2, t, 'grant'), (sc, t, s, 'revoke');
  insert into public.scan_attempts (kind, person_id, ok) values ('pin', s, true), ('pin', o, true);
  insert into public.sign_in_attempts (email, ip_hash, kind)
  values ('s@' || p_slug || '.invalid', 'h', 'check'), ('o@' || p_slug || '.invalid', 'h', 'check');
  insert into public.settings_changes (school_id, key, old, new, changed_by) values (sc, 'x', '1', '2', t);

  -- rooms, kiosks, tickets
  insert into public.rooms (school_id, name) values (sc, 'Room ' || p_slug) returning id into room;
  insert into public.kiosk_devices (school_id, room_id, name, token_hash, paired_by, last_ip, last_seen_at)
  values (sc, room, 'Kiosk', decode(md5(p_slug), 'hex'), t, '10.0.0.1', now()) returning id into dev;
  insert into public.kiosk_pairings (code, school_id, room_id, name, created_by)
  values (substr(md5(p_slug), 1, 6), sc, room, 'Kiosk', t);
  update public.join_links set created_by = t where school_id = sc and kind = 'student' and revoked_at is null;
  insert into public.scan_tickets (school_id, device_id, shift_id, room_id, method, redeemed_by)
  values (sc, dev, sh2, room, 'kiosk_code', s);

  -- canvas
  insert into public.canvas_assignments (school_id, term_id, canvas_course_id, name, points_possible, hours_goal, status, created_by)
  values (sc, tm, 1, 'Hours', 100, 10, 'planned', t) returning id into asg;
  insert into public.canvas_overrides (assignment_id, person_id, school_id, kind, reason, set_by) values (asg, s, sc, 'excused', 'sick', t);
  insert into public.canvas_push_batches (id, school_id, assignment_id, created_by, target_hours, status)
  values (gen_random_uuid(), sc, asg, t, 10, 'done') returning id into pb;
  insert into public.canvas_pushes (school_id, assignment_id, person_id, hours, score, batch_id) values (sc, asg, s, 2, 20, pb);

  -- an import run that wrote o and carries both people in its plan
  insert into public.import_runs (school_id, kind, status, created_by, plan, applied_at)
  values (sc, 'sug', 'planned', t, jsonb_build_object('people', jsonb_build_array(
    jsonb_build_object('key', 'k1', 'email', 's@' || p_slug || '.invalid', 'full_name', 'Stu Dent', 'canvas_user_id', '7'),
    jsonb_build_object('key', 'k2', 'email', 'o@' || p_slug || '.invalid', 'full_name', 'Other', 'canvas_user_id', '8'))), null)
  returning id into ir;
  update public.people set import_run_id = ir where id = o;
  update public.events set import_run_id = ir where id = ev;

  perform pg_temp.put(p_slug || ':school', sc::text);
  perform pg_temp.put(p_slug || ':t', t::text);
  perform pg_temp.put(p_slug || ':t2', t2::text);
  perform pg_temp.put(p_slug || ':s', s::text);
  perform pg_temp.put(p_slug || ':o', o::text);
  perform pg_temp.put(p_slug || ':ir', ir::text);
end $$;

-- A comparable fingerprint of one school: its row count in every table that has a school_id, plus the person-owned
-- tables that have none.
create function pg_temp.fp(p_slug text) returns text language plpgsql as $$
declare r record; v text := ''; n bigint; sc uuid := pg_temp.c(p_slug || ':school');
begin
  for r in select c.table_name from information_schema.columns c
             join pg_class k on k.relname = c.table_name and k.relnamespace = 'public'::regnamespace and k.relkind = 'r'
            where c.table_schema = 'public' and c.column_name = 'school_id' order by 1 loop
    execute format('select count(*) from public.%I where school_id = $1', r.table_name) into n using sc;
    v := v || r.table_name || '=' || n || ',';
  end loop;
  for r in select * from (values ('person_sms'), ('push_subscriptions'), ('sms_codes'), ('pass_seeds')) t (tbl) loop
    execute format('select count(*) from public.%I where person_id in (select id from public.people where school_id = $1)', r.tbl) into n using sc;
    v := v || r.tbl || '=' || n || ',';
  end loop;
  v := v || 'signups=' || pg_temp.n(format('select count(*) from public.signups where shift_id in (select id from public.shifts where school_id = %L)', sc));
  v := v || ',sessions=' || pg_temp.n(format('select count(*) from public.sessions where shift_id in (select id from public.shifts where school_id = %L)', sc));
  return v;
end $$;

select pg_temp.mk('offa');
select pg_temp.mk('offb');

-- ===================================================================== guard and grants

do $$
declare v_s uuid := pg_temp.c('offa:s');
begin
  -- the named code, as the database owner holding a non-service JWT
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform pg_temp.errs(format('select public.delete_person(%L)', v_s), 'service_role_only');
  perform pg_temp.errs(format('select public.offboard_school(%L)', pg_temp.c('offa:school')), 'service_role_only');
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform pg_temp.ck(pg_temp.err(format('select public.delete_person(%L, true)', v_s)) is null, 'service role refused ' || coalesce(pg_temp.err(format('select public.delete_person(%L, true)', v_s)), ''));
  -- no JWT at all (SQL editor, migrations) is the owner and is allowed
  perform set_config('request.jwt.claim.role', '', true);
  perform pg_temp.ck(pg_temp.err(format('select public.delete_person(%L, true)', v_s)) is null, 'owner without JWT refused');
  perform set_config('request.jwt.claim.role', 'service_role', true);

  -- signed-in users and anon cannot even call them
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform pg_temp.errs_as('authenticated', format('select public.delete_person(%L)', v_s), 'permission denied for function delete_person');
  perform pg_temp.errs_as('authenticated', format('select public.offboard_school(%L)', pg_temp.c('offa:school')), 'permission denied for function offboard_school');
  perform pg_temp.errs_as('authenticated', 'select public.sweep_retention()', 'permission denied for function sweep_retention');
  perform pg_temp.errs_as('anon', 'select public.sweep_retention()', 'permission denied for function sweep_retention');
  perform set_config('request.jwt.claim.role', 'service_role', true);

  perform pg_temp.errs(format('select public.delete_person(%L)', gen_random_uuid()), 'person_not_found');
  perform pg_temp.errs(format('select public.offboard_school(%L)', gen_random_uuid()), 'school_not_found');
end $$;

-- ===================================================================== ledger trigger

do $$
declare v_h uuid := pg_temp.c('offa:hs'); v_t uuid := pg_temp.c('offa:t'); v_x uuid;
begin
  perform pg_temp.errs(format('delete from public.hours_entries where id = %L', v_h), 'ledger_is_append_only');
  perform set_config('gatsby.ledger_delete', 'offboard', true);
  -- only the actor columns may change
  perform pg_temp.ck(pg_temp.err(format('update public.hours_entries set created_by = null where id = %L', v_h)) is null, 'actor update refused');
  perform pg_temp.errs(format('update public.hours_entries set hours = 9 where id = %L', v_h), 'ledger_is_append_only');
  perform pg_temp.errs(format('update public.hours_entries set hours = 9, created_by = null where id = %L', v_h), 'ledger_is_append_only');
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
  values (pg_temp.c('offa:school'), pg_temp.c('offa:o'), 'manual', 1, 'Throwaway', v_t) returning id into v_x;
  perform pg_temp.ck(pg_temp.err(format('delete from public.hours_entries where id = %L', v_x)) is null, 'delete refused under offboard flag');
  perform set_config('gatsby.ledger_delete', '', true);
  perform pg_temp.errs(format('update public.hours_entries set created_by = %L where id = %L', v_t, v_h), 'ledger_is_append_only');
end $$;

-- ===================================================================== access_log trigger

do $$
declare sc uuid := pg_temp.c('offa:school');
begin
  perform pg_temp.errs(format('delete from public.access_log where school_id = %L', sc), 'access_log_append_only');
  perform set_config('gatsby.offboarding', 'on', true);
  perform pg_temp.errs(format('update public.access_log set detail = ''{}'' where school_id = %L', sc), 'access_log_append_only');
  insert into public.access_log (school_id, actor_id, target_id, action) values (sc, pg_temp.c('offa:t'), pg_temp.c('offa:t2'), 'renew');
  perform pg_temp.ck(pg_temp.err(format('delete from public.access_log where school_id = %L and action = ''renew''', sc)) is null, 'delete refused under offboarding flag');
  perform set_config('gatsby.offboarding', '', true);
  perform pg_temp.errs(format('delete from public.access_log where school_id = %L', sc), 'access_log_append_only');
  -- the flag is gone after an RPC returns, so a later plain delete in the same transaction still fails
  perform public.delete_person(pg_temp.c('offa:t2'), true);
  perform pg_temp.ck(coalesce(current_setting('gatsby.offboarding', true), '') = '', 'offboarding flag left on');
  perform pg_temp.ck(coalesce(current_setting('gatsby.ledger_delete', true), '') = '', 'ledger flag left on');
  perform pg_temp.errs(format('delete from public.access_log where school_id = %L', sc), 'access_log_append_only');
  perform public.offboard_school(sc, true);
  perform pg_temp.ck(coalesce(current_setting('gatsby.offboarding', true), '') = '', 'offboarding flag left on after school');
  perform pg_temp.errs(format('delete from public.access_log where school_id = %L', sc), 'access_log_append_only');
end $$;

-- ===================================================================== delete_person (student), staff, school

-- Which foreign keys to people the fixture exercises: every one must have a row about s or t before the deletes,
-- so the audit below cannot pass by looking at empty tables.
do $$
declare r record; n bigint; v_missing text := '';
begin
  for r in select c.conrelid::regclass::text as tbl, a.attname as col
             from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
            where c.contype = 'f' and c.confrelid = 'public.people'::regclass loop
    execute format('select count(*) from %s where %I in ($1, $2, $3)', r.tbl, r.col)
      into n using pg_temp.c('offa:s'), pg_temp.c('offa:t'), pg_temp.c('offa:t2');
    if n = 0 and r.tbl || '.' || r.col not in ('people.school_id') then v_missing := v_missing || r.tbl || '.' || r.col || ' '; end if;
  end loop;
  -- tables whose people column is school-level or whose rows need a state the fixture does not reach
  v_missing := regexp_replace(v_missing, '(canvas_links|canvas_overrides|memberships|school_canvas_senders|group_members)\.school_id ', '', 'g');
  perform pg_temp.ck(v_missing = '', 'fixture leaves foreign keys to people unexercised: ' || v_missing);
end $$;

create function pg_temp.audit_gone(p_id uuid) returns void language plpgsql as $$
declare r record; n bigint; v_cnt int := 0;
begin
  for r in select c.conrelid::regclass::text as tbl, a.attname as col
             from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
            where c.contype = 'f' and c.confrelid = 'public.people'::regclass loop
    execute format('select count(*) from %s where %I = $1', r.tbl, r.col) into n using p_id;
    perform pg_temp.ck(n = 0, format('%s.%s still references the deleted person (%s rows)', r.tbl, r.col, n));
    v_cnt := v_cnt + 1;
  end loop;
  perform pg_temp.ck(v_cnt >= 40, 'audit looked at too few foreign keys: ' || v_cnt);
  perform pg_temp.ck(not exists (select 1 from public.people where id = p_id), 'person row still there');
end $$;

do $$
declare
  v_s uuid := pg_temp.c('offa:s'); v_o uuid := pg_temp.c('offa:o'); v_t uuid := pg_temp.c('offa:t'); v_t2 uuid := pg_temp.c('offa:t2');
  v_dry jsonb; v_real jsonb; v_before_b text := pg_temp.fp('offb'); v_other_before text; sc uuid := pg_temp.c('offa:school');
  v_auth_s uuid := pg_temp.c('offa:auth_s');
begin
  v_other_before := concat_ws(',',
    (select count(*) from public.signups where person_id = v_o), (select count(*) from public.hours_entries where person_id = v_o),
    (select count(*) from public.person_sms where person_id = v_o), (select count(*) from public.push_subscriptions where person_id = v_o),
    (select count(*) from public.outbound_messages where person_id = v_o), (select count(*) from public.sessions where person_id = v_o));

  -- dry run: exact counts, nothing deleted
  v_dry := public.delete_person(v_s, true);
  perform pg_temp.ck((v_dry ->> 'dry_run')::boolean, 'dry_run flag');
  perform pg_temp.ck((v_dry #>> '{counts,people}')::int = 1 and (v_dry #>> '{counts,signups}')::int = 2
    and (v_dry #>> '{counts,person_sms}')::int = 1 and (v_dry #>> '{counts,push_subscriptions}')::int = 1
    and (v_dry #>> '{counts,sms_codes}')::int = 1 and (v_dry #>> '{counts,canvas_links}')::int = 1
    and (v_dry #>> '{counts,pass_seeds}')::int = 1 and (v_dry #>> '{counts,canvas_overrides}')::int = 1
    and (v_dry #>> '{counts,canvas_pushes}')::int = 1 and (v_dry #>> '{counts,hours_entries}')::int = 2
    and (v_dry #>> '{counts,sessions}')::int = 1 and (v_dry #>> '{counts,scan_attempts}')::int = 1
    and (v_dry #>> '{counts,sign_in_attempts}')::int = 1 and (v_dry #>> '{counts,access_log}')::int = 1
    and (v_dry #>> '{counts,auth_users}')::int = 1 and (v_dry #>> '{counts,import_plans}')::int = 1,
    'dry run counts: ' || v_dry::text);
  perform pg_temp.ck(exists (select 1 from public.people where id = v_s) and exists (select 1 from auth.users where id = v_auth_s)
    and exists (select 1 from public.signups where person_id = v_s) and exists (select 1 from public.hours_entries where person_id = v_s)
    and exists (select 1 from public.person_sms where person_id = v_s), 'dry run deleted something');
  perform pg_temp.ck(jsonb_array_length((select plan -> 'people' from public.import_runs where id = pg_temp.c('offa:ir'))) = 2, 'dry run changed the plan');

  -- real run
  v_real := public.delete_person(v_s);
  perform pg_temp.ck(v_real -> 'counts' = v_dry -> 'counts', 'real counts differ from the dry run: ' || v_real::text || ' vs ' || v_dry::text);
  perform pg_temp.audit_gone(v_s);
  perform pg_temp.ck(not exists (select 1 from auth.users where id = v_auth_s), 'auth user kept');
  perform pg_temp.ck(not exists (select 1 from public.person_sms where person_id = v_s)
    and not exists (select 1 from public.sms_codes where person_id = v_s)
    and not exists (select 1 from public.push_subscriptions where person_id = v_s)
    and not exists (select 1 from public.signups where person_id = v_s)
    and not exists (select 1 from public.sessions where person_id = v_s)
    and not exists (select 1 from public.hours_entries where person_id = v_s)
    and not exists (select 1 from public.outbound_messages where person_id = v_s)
    and not exists (select 1 from public.access_log where target_id = v_s)
    and not exists (select 1 from public.scan_attempts where person_id = v_s)
    and not exists (select 1 from public.sign_in_attempts where email = 's@offa.invalid')
    and not exists (select 1 from public.batch_items where signup_id = pg_temp.c('offa:gs')), 'subject rows of the student remain');
  perform pg_temp.ck(jsonb_array_length((select plan -> 'people' from public.import_runs where id = pg_temp.c('offa:ir'))) = 1
    and not exists (select 1 from public.import_runs where id = pg_temp.c('offa:ir') and plan::text like '%s@offa.invalid%'), 'student still in the import plan');
  -- the other student is untouched except for the one promotion text (outbound count minus 1) when s dropped out of the full shift
  perform pg_temp.ck(v_other_before = concat_ws(',',
    (select count(*) from public.signups where person_id = v_o), (select count(*) from public.hours_entries where person_id = v_o),
    (select count(*) from public.person_sms where person_id = v_o), (select count(*) from public.push_subscriptions where person_id = v_o),
    (select count(*) - 1 from public.outbound_messages where person_id = v_o), (select count(*) from public.sessions where person_id = v_o)),
    'another person lost rows ' || v_other_before);
  perform pg_temp.ck((select slot from public.signups where person_id = v_o and shift_id = pg_temp.c('offa:sh')) = 'confirmed', 'waitlist not promoted');
  -- rows the student acted in survive with the actor gone
  perform pg_temp.ck((select count(*) from public.hours_entries where person_id = v_o and created_by is null and kind = 'shift') = 1, 'ledger row lost or kept its actor');
  perform pg_temp.ck((select count(*) from public.hours_entries where person_id = v_o and voided_by is null and voided_at is not null) = 1, 'voided_by kept');
  perform pg_temp.ck((select count(*) from public.officer_actions where actor_id is null and person_id = v_o) = 1, 'officer action lost');
  perform pg_temp.ck(exists (select 1 from public.signups where person_id = v_o and overlap_override_by = v_t), 'unrelated actor changed');
  perform pg_temp.ck(pg_temp.fp('offb') = v_before_b, 'the other school changed');

  -- staff: every row they made survives, detached
  v_dry := public.delete_person(v_t, true);
  perform pg_temp.ck((v_dry #>> '{counts,detached}')::int > 15 and (v_dry #>> '{counts,access_grants}')::int = 1, 'staff dry run: ' || v_dry::text);
  v_real := public.delete_person(v_t);
  perform pg_temp.ck(v_real -> 'counts' = v_dry -> 'counts', 'staff real counts differ from the dry run');
  perform pg_temp.audit_gone(v_t);
  perform pg_temp.ck(exists (select 1 from public.events where id = pg_temp.c('offa:ev') and created_by is null), 'event lost or kept actor');
  perform pg_temp.ck(exists (select 1 from public.batches where school_id = sc and created_by is null and voided_by is null), 'batch lost or kept actor');
  perform pg_temp.ck(exists (select 1 from public.access_grants where person_id = v_t2 and granted_by is null and revoked_by is null), 'grant lost or kept actor');
  perform pg_temp.ck(not exists (select 1 from public.access_grants where person_id = v_t), 'staff grants kept');
  perform pg_temp.ck(exists (select 1 from public.schedule_batches where school_id = sc and actor is null and undone_by = v_t2), 'schedule batch lost or kept actor');
  perform pg_temp.ck(exists (select 1 from public.schedule_edits where school_id = sc and actor is null), 'schedule edit lost or kept actor');
  perform pg_temp.ck(exists (select 1 from public.door_scans where shift_id = pg_temp.c('offa:sh2') and actor_id is null), 'door scan lost or kept actor');
  perform pg_temp.ck(exists (select 1 from public.paper_scans where school_id = sc and scanned_by is null), 'paper scan lost or kept actor');
  perform pg_temp.ck(exists (select 1 from public.officer_actions where school_id = sc and actor_id is null and person_id = v_o), 'staff officer action lost');
  perform pg_temp.ck(exists (select 1 from public.canvas_assignments where school_id = sc and created_by is null), 'assignment lost or kept actor');
  perform pg_temp.ck(exists (select 1 from public.shifts where id = pg_temp.c('offa:sh2') and closed_by is null and closed_at is not null) , 'shift closed_by not detached');
  perform pg_temp.ck(exists (select 1 from public.import_runs where id = pg_temp.c('offa:ir') and created_by is null), 'import run lost or kept actor');
  perform pg_temp.ck(exists (select 1 from public.hours_entries where school_id = sc and person_id = v_o and kind = 'manual' and created_by is null), 'ledger row created by staff lost or kept actor');
  perform pg_temp.ck(pg_temp.fp('offb') = v_before_b, 'the other school changed after staff delete');
end $$;

-- ===================================================================== offboard_school

do $$
declare
  v_dry jsonb; v_real jsonb; sc uuid := pg_temp.c('offb:school'); r record; n bigint; v_other text; v_before_a text;
begin
  perform pg_temp.mk('offc');
  v_other := pg_temp.fp('offc');
  v_dry := public.offboard_school(sc, true);
  perform pg_temp.ck((v_dry #>> '{counts,people}')::int = 4 and (v_dry #>> '{counts,schools}')::int = 1
    and (v_dry #>> '{counts,hours_entries}')::int = 4 and (v_dry #>> '{counts,person_sms}')::int = 3
    and (v_dry #>> '{counts,access_log}')::int = 3 and (v_dry #>> '{counts,import_runs}')::int = 1
    and (v_dry #>> '{counts,auth_users}')::int = 3 and (v_dry #>> '{counts,signups}')::int = 5, 'school dry run counts: ' || v_dry::text);
  perform pg_temp.ck(exists (select 1 from public.schools where id = sc) and pg_temp.fp('offb') like '%people=4%', 'school dry run deleted something');

  v_real := public.offboard_school(sc);
  perform pg_temp.ck(v_real -> 'counts' = v_dry -> 'counts', 'school real counts differ from the dry run');
  perform pg_temp.ck(not exists (select 1 from public.schools where id = sc), 'school row still there');
  for r in select c.table_name from information_schema.columns c
             join pg_class k on k.relname = c.table_name and k.relnamespace = 'public'::regnamespace and k.relkind = 'r'
            where c.table_schema = 'public' and c.column_name = 'school_id' order by 1 loop
    execute format('select count(*) from public.%I where school_id = $1', r.table_name) into n using sc;
    perform pg_temp.ck(n = 0, format('%s still has %s rows for the school', r.table_name, n));
  end loop;
  perform pg_temp.ck(not exists (select 1 from public.person_sms where person_id in (pg_temp.c('offb:s'), pg_temp.c('offb:o'), pg_temp.c('offb:t')))
    and not exists (select 1 from public.push_subscriptions where person_id in (pg_temp.c('offb:s'), pg_temp.c('offb:o')))
    and not exists (select 1 from public.sms_codes where person_id = pg_temp.c('offb:s'))
    and not exists (select 1 from public.canvas_links where person_id = pg_temp.c('offb:s'))
    and not exists (select 1 from public.pass_seeds where person_id = pg_temp.c('offb:s'))
    and not exists (select 1 from public.scan_attempts where person_id in (pg_temp.c('offb:s'), pg_temp.c('offb:o')))
    and not exists (select 1 from public.sign_in_attempts where email like '%@offb.invalid')
    and not exists (select 1 from auth.users where email like '%@offb.invalid'), 'school people rows remain');
  perform pg_temp.ck(pg_temp.fp('offc') = v_other, 'the other school changed');
  perform pg_temp.ck(exists (select 1 from auth.users where email = 's@offc.invalid'), 'the other school lost an auth user');
  perform pg_temp.errs(format('select public.offboard_school(%L)', sc), 'school_not_found');
end $$;

-- ===================================================================== retention

do $$
declare
  v_c jsonb; sc uuid; v_s uuid; v_t uuid; v_sh uuid; v_gs uuid; v_se uuid; v_dev uuid; v_room uuid;
  v_old timestamptz := now() - interval '400 days'; v_msg text;
begin
  perform pg_temp.mk('offr');
  sc := pg_temp.c('offr:school'); v_s := pg_temp.c('offr:s'); v_t := pg_temp.c('offr:t'); v_sh := pg_temp.c('offr:sh2'); v_gs := pg_temp.c('offr:gs');
  select id into v_se from public.sessions where signup_id = v_gs;
  select id, room_id into v_dev, v_room from public.kiosk_devices where school_id = sc;
  -- everything the fixture made is fresh; add old rows next to it
  delete from public.outbound_messages where school_id = sc;
  insert into public.outbound_messages (school_id, person_id, kind, body, status, created_at) values
    (sc, v_s, 'reminder', 'Gatsby: old sent', 'sent', now() - interval '181 days'),
    (sc, v_s, 'reminder', 'Gatsby: old failed', 'failed', now() - interval '181 days'),
    (sc, v_s, 'reminder', 'Gatsby: old canceled', 'canceled', now() - interval '181 days'),
    (sc, v_s, 'reminder', 'Gatsby: fresh sent', 'sent', now() - interval '179 days'),
    (sc, v_s, 'reminder', 'Gatsby: old queued', 'queued', now() - interval '400 days'),
    (sc, v_s, 'reminder', 'Gatsby: old sending', 'sending', now() - interval '400 days'),
    (sc, v_s, 'reminder', 'Gatsby: old held', 'held', now() - interval '400 days');
  insert into public.door_scans (item_id, shift_id, actor_id, result, created_at) values
    (gen_random_uuid(), v_sh, v_t, '{"old":1}', now() - interval '91 days'),
    (gen_random_uuid(), v_sh, v_t, '{"fresh":1}', now() - interval '89 days');
  insert into public.checkout_proposals (school_id, session_id, signup_id, person_id, leave_at, reply, status, created_at) values
    (sc, v_se, v_gs, v_s, now(), 'old', 'dismissed', now() - interval '91 days'),
    (sc, v_se, v_gs, v_s, now(), 'fresh', 'dismissed', now() - interval '89 days');
  insert into public.staff_alerts (school_id, kind, person_id, shift_id, signup_id, reason, created_at) values
    (sc, 'dropped_late', v_s, v_sh, v_gs, 'old', now() - interval '181 days'),
    (sc, 'dropped_late', v_s, v_sh, v_gs, 'fresh', now() - interval '179 days');
  insert into public.settings_changes (school_id, key, new, changed_at) values
    (sc, 'old', '1', now() - interval '366 days'), (sc, 'fresh', '1', now() - interval '364 days');
  insert into public.paper_scans (school_id, scanned_by, month, status, scanned_at) values
    (sc, v_t, current_date, 'read', now() - interval '366 days'), (sc, v_t, current_date, 'read', now() - interval '364 days');
  update public.kiosk_devices set last_ip = '10.0.0.1', last_seen_at = now() - interval '31 days' where id = v_dev;
  insert into public.kiosk_devices (school_id, room_id, name, token_hash, last_ip, last_seen_at) values
    (sc, v_room, 'Fresh', decode(md5('f1'), 'hex'), '10.0.0.2', now() - interval '29 days'),
    (sc, v_room, 'Never seen, old', decode(md5('f2'), 'hex'), '10.0.0.3', null);
  update public.kiosk_devices set paired_at = now() - interval '40 days' where name = 'Never seen, old';
  insert into public.kiosk_devices (school_id, room_id, name, token_hash, last_ip, last_seen_at, paired_at)
  values (sc, v_room, 'Never seen, new', decode(md5('f3'), 'hex'), '10.0.0.4', null, now() - interval '2 days');
  update public.push_subscriptions set created_at = now() - interval '31 days' where person_id = v_s;
  insert into public.push_subscriptions (person_id, endpoint, p256dh, auth, user_agent, created_at)
  values (v_s, 'https://push.invalid/fresh', 'k', 'a', 'Mozilla fresh', now() - interval '29 days');

  v_c := public.sweep_retention();

  perform pg_temp.ck((select count(*) from public.outbound_messages where school_id = sc and status in ('sent', 'failed', 'canceled')) = 1
    and exists (select 1 from public.outbound_messages where body = 'Gatsby: fresh sent'), 'outbound_messages: old finished rows should go, the fresh one stay');
  perform pg_temp.ck((select count(*) from public.outbound_messages where school_id = sc and status in ('queued', 'sending', 'held') and created_at < now() - interval '399 days') = 3,
    'queued, sending and held messages must never be swept');
  perform pg_temp.ck((select count(*) from public.door_scans where shift_id = v_sh and result ? 'old') = 0
    and (select count(*) from public.door_scans where shift_id = v_sh and result ? 'fresh') = 1, 'door_scans');
  perform pg_temp.ck((select count(*) from public.checkout_proposals where reply = 'old') = 0
    and (select count(*) from public.checkout_proposals where reply = 'fresh') = 1, 'checkout_proposals');
  perform pg_temp.ck((select count(*) from public.staff_alerts where reason = 'old') = 0
    and (select count(*) from public.staff_alerts where reason = 'fresh') = 1, 'staff_alerts');
  perform pg_temp.ck((select count(*) from public.settings_changes where school_id = sc and key = 'old') = 0
    and (select count(*) from public.settings_changes where school_id = sc and key = 'fresh') = 1, 'settings_changes');
  perform pg_temp.ck((select count(*) from public.paper_scans where school_id = sc and scanned_at < now() - interval '365 days') = 0
    and (select count(*) from public.paper_scans where school_id = sc and scanned_at > now() - interval '365 days' and scanned_at < now() - interval '300 days') = 1, 'paper_scans');
  perform pg_temp.ck((select last_ip from public.kiosk_devices where id = v_dev) is null
    and (select last_ip from public.kiosk_devices where name = 'Fresh') is not null
    and (select last_ip from public.kiosk_devices where name = 'Never seen, old') is null
    and (select last_ip from public.kiosk_devices where name = 'Never seen, new') is not null, 'kiosk_devices.last_ip');
  perform pg_temp.ck((select user_agent from public.push_subscriptions where endpoint like '%/offr/s') is null
    and (select user_agent from public.push_subscriptions where endpoint = 'https://push.invalid/fresh') is not null
    and (select count(*) from public.push_subscriptions where person_id = v_s) = 2, 'push_subscriptions.user_agent');
  perform pg_temp.ck((v_c ->> 'outbound_messages')::int = 3 and (v_c ->> 'door_scans')::int = 1 and (v_c ->> 'checkout_proposals')::int = 1
    and (v_c ->> 'staff_alerts')::int = 1 and (v_c ->> 'settings_changes')::int = 1 and (v_c ->> 'paper_scans')::int = 1
    and (v_c ->> 'kiosk_device_ips')::int = 2 and (v_c ->> 'push_user_agents')::int = 1, 'sweep counts: ' || v_c::text);
  -- a phone number is never retention data
  perform pg_temp.ck(exists (select 1 from public.person_sms where person_id = v_s and phone = '+14155550001'), 'sweep_retention touched person_sms');
  perform pg_temp.ck(public.sweep_retention() = '{"door_scans":0,"paper_scans":0,"staff_alerts":0,"kiosk_device_ips":0,"push_user_agents":0,"settings_changes":0,"outbound_messages":0,"checkout_proposals":0}'::jsonb,
    'second sweep should find nothing');
  select string_agg(jobname, ',') into v_msg from cron.job where jobname = 'sweep-retention';
  perform pg_temp.ck(not exists (select 1 from pg_extension where extname = 'pg_cron') or v_msg = 'sweep-retention', 'sweep-retention is not scheduled');
end $$;

-- ===================================================================== import plan PII

do $$
declare v_sc uuid := pg_temp.c('offr:school'); v_run uuid; v_plan jsonb; p jsonb;
begin
  v_plan := jsonb_build_object('version', 1, 'people', jsonb_build_array(
    jsonb_build_object('key', 'a', 'email', 'a@x.invalid', 'full_name', 'A Person', 'role', 'student', 'phone', '+14155550999', 'canvas_user_id', '123'),
    jsonb_build_object('key', 'b', 'email', 'b@x.invalid', 'full_name', 'B Person', 'role', 'staff', 'phone', '+14155550998')));
  -- planned runs keep everything
  insert into public.import_runs (school_id, kind, status, plan) values (v_sc, 'sug', 'planned', v_plan) returning id into v_run;
  perform pg_temp.ck((select plan -> 'people' -> 0 ? 'phone' from public.import_runs where id = v_run), 'planned plan lost its phone');
  -- applied: phone goes, canvas_user_id stays for a re-apply after undo
  update public.import_runs set status = 'applied', applied_at = now() where id = v_run;
  select plan -> 'people' into p from public.import_runs where id = v_run;
  perform pg_temp.ck(not (p -> 0 ? 'phone') and not (p -> 1 ? 'phone') and p -> 0 ->> 'canvas_user_id' = '123', 'applied plan: ' || p::text);
  -- undone and applied again still reads the canvas id
  update public.import_runs set status = 'undone', undone_at = now() where id = v_run;
  update public.import_runs set status = 'applied', applied_at = now() where id = v_run;
  perform pg_temp.ck((select plan -> 'people' -> 0 ->> 'canvas_user_id' from public.import_runs where id = v_run) = '123', 'canvas id lost before lock');
  -- locked: the canvas id goes too; keys, emails and names stay
  update public.import_runs set status = 'locked', locked_at = now() where id = v_run;
  select plan -> 'people' into p from public.import_runs where id = v_run;
  perform pg_temp.ck(not (p -> 0 ? 'canvas_user_id') and not (p -> 0 ? 'phone') and p -> 0 ->> 'key' = 'a' and p -> 0 ->> 'email' = 'a@x.invalid'
    and p -> 1 ->> 'full_name' = 'B Person' and (select plan ->> 'version' from public.import_runs where id = v_run) = '1', 'locked plan: ' || p::text);
  -- inserted already locked, and a plan without people
  insert into public.import_runs (school_id, kind, status, plan, locked_at) values (v_sc, 'sug', 'locked', v_plan, now()) returning id into v_run;
  perform pg_temp.ck(not (select plan::text like '%canvas_user_id%' or plan::text like '%phone%' from public.import_runs where id = v_run), 'insert as locked');
  insert into public.import_runs (school_id, kind, status, plan) values (v_sc, 'sug', 'applied', '{"version":1}') returning id into v_run;
  perform pg_temp.ck((select plan from public.import_runs where id = v_run) = '{"version":1}', 'plan without people changed');
  -- the backfill statement the migration ran strips old rows
  alter table public.import_runs disable trigger import_runs_strip_pii;
  insert into public.import_runs (school_id, kind, status, plan) values (v_sc, 'sug', 'locked', v_plan) returning id into v_run;
  alter table public.import_runs enable trigger import_runs_strip_pii;
  perform pg_temp.ck((select plan::text like '%phone%' from public.import_runs where id = v_run), 'fixture for the backfill');
  update public.import_runs set plan = plan where status in ('applied', 'locked') and plan is not null;
  perform pg_temp.ck(not (select plan::text like '%phone%' or plan::text like '%canvas_user_id%' from public.import_runs where id = v_run), 'backfill');
end $$;

-- ===================================================================== phone numbers are opt-in only

create function pg_temp.as_(p_auth uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', p_auth)::text, true);
  set local role authenticated;
end $$;

do $$
declare
  v_s uuid := pg_temp.c('offr:s'); v_o uuid := pg_temp.c('offr:o'); v_t uuid := pg_temp.c('offr:t'); sc uuid := pg_temp.c('offr:school');
  v_hash text := encode(extensions.digest('gatsby-sms-stop:+14155550777', 'sha256'), 'hex'); n bigint; v_ok boolean;
begin
  -- a number without an opt-in is never queued and never claimed
  perform pg_temp.ck(not exists (select 1 from public.person_sms where person_id = v_t and sms_opt_in_at is not null), 'fixture: staff number has no opt-in');
  perform pg_temp.ck(public._enqueue_sms(v_t, 'reminder', null, null, 'Gatsby: hi', null) = false, 'enqueued for a number without opt-in');
  insert into public.outbound_messages (school_id, person_id, kind, body, status, send_after) values (sc, v_t, 'reminder', 'Gatsby: sneaky', 'queued', now() - interval '1 minute');
  perform pg_temp.ck((select count(*) from public.claim_messages(100, now())
                       where body = 'Gatsby: sneaky' or phone = '+14155550003') = 0, 'claim_messages returned a number without opt-in');

  -- opt-out in the app deletes the number and the code, cancels the queue, and the teacher view shows not opted in
  insert into public.outbound_messages (school_id, person_id, kind, body, status, send_after) values (sc, v_s, 'reminder', 'Gatsby: queued', 'queued', now() + interval '1 hour');
  perform pg_temp.as_(pg_temp.c('offr:auth_s'));
  perform public.sms_opt_out();
  reset role;
  perform pg_temp.ck(not exists (select 1 from public.person_sms where person_id = v_s), 'opt-out left the number');
  perform pg_temp.ck(not exists (select 1 from public.sms_codes where person_id = v_s), 'opt-out left the code');
  perform pg_temp.ck((select status from public.outbound_messages where body = 'Gatsby: queued') = 'canceled', 'opt-out left the queue');
  perform pg_temp.ck(exists (select 1 from public.person_sms where person_id = v_o), 'opt-out touched someone else');
  perform pg_temp.as_(pg_temp.c('offr:auth_t'));
  perform pg_temp.ck((select opted_in from public.sms_status() where person_id = v_s) = false, 'sms_status still opted in');
  reset role;

  -- the app can take the number again
  perform pg_temp.as_(pg_temp.c('offr:auth_s'));
  perform public.set_sms_opt_in('(415) 555-0004');
  reset role;
  perform pg_temp.ck((select phone from public.person_sms where person_id = v_s) = '+14155550004', 'opt-in again');

  -- STOP deletes the number of the person last texted (v_o, who has a code and a queued text; the other holder keeps theirs),
  -- writes only a hash, and blocks set_sms_opt_in until START
  update public.person_sms set phone = '+14155550777' where person_id in (v_s, v_o);
  insert into public.sms_codes (person_id, phone, code_hash, expires_at) values (v_o, '+14155550777', 'x', now() + interval '5 minutes') on conflict do nothing;
  insert into public.outbound_messages (school_id, person_id, kind, body, status, send_after) values (sc, v_o, 'reminder', 'Gatsby: before stop', 'queued', now() + interval '1 hour');
  perform pg_temp.ck(public.sms_inbound('+14155550777', ' stop ') = 'stop', 'stop verb');
  perform pg_temp.ck(not exists (select 1 from public.person_sms where person_id = v_o) and not exists (select 1 from public.sms_codes where person_id = v_o), 'STOP left rows');
  perform pg_temp.ck(exists (select 1 from public.person_sms where person_id = v_s and phone = '+14155550777'), 'STOP reached the holder who was not texted');
  perform pg_temp.ck((select status from public.outbound_messages where body = 'Gatsby: before stop') = 'canceled', 'STOP left the queue');
  perform pg_temp.ck(exists (select 1 from public.sms_stops where phone_hash = v_hash), 'STOP recorded no hash');
  perform pg_temp.ck(not exists (select 1 from public.sms_stops where phone_hash like '%555%') and (select count(*) from public.sms_stops) = 1, 'sms_stops keeps something readable');
  perform pg_temp.as_(pg_temp.c('offr:auth_o'));
  perform pg_temp.errs('select public.set_sms_opt_in(''+14155550777'')', 'number_stopped');
  perform pg_temp.errs('select public.set_sms_opt_in(''(415) 555-0777'')', 'number_stopped');
  reset role;
  perform pg_temp.ck(public.sms_inbound('+14155550777', 'HELP') = 'help' and exists (select 1 from public.sms_stops where phone_hash = v_hash), 'HELP changed state');
  perform pg_temp.ck(public.sms_inbound('+14155550777', 'Start') = 'start', 'START verb');
  perform pg_temp.ck(not exists (select 1 from public.sms_stops where phone_hash = v_hash), 'START left the hash');
  perform pg_temp.ck(not exists (select 1 from public.person_sms where person_id = v_o), 'START resurrected the number');
  perform pg_temp.as_(pg_temp.c('offr:auth_o'));
  perform public.set_sms_opt_in('+14155550777');
  reset role;
  perform pg_temp.ck(exists (select 1 from public.person_sms where person_id = v_o and sms_opt_in_at is not null), 'opt-in after START');
  perform pg_temp.ck(public.sms_inbound('+14155550777', 'what is this') = 'other', 'other');

  -- only the server can read the stop list
  perform pg_temp.errs_as('authenticated', 'select * from public.sms_stops', 'permission denied for table sms_stops');
  perform pg_temp.errs_as('anon', 'select * from public.sms_stops', 'permission denied for table sms_stops');
end $$;

-- ===================================================================== idempotent re-run

\i supabase/migrations/20270106100000_offboarding_retention.sql

do $$
begin
  perform pg_temp.ck((select count(*) from pg_trigger where tgname = 'import_runs_strip_pii') = 1, 'strip trigger duplicated');
  perform pg_temp.errs('select public.delete_person(gen_random_uuid())', 'person_not_found');
  perform pg_temp.ck((select count(*) from cron.job where jobname = 'sweep-retention') <= 1, 'cron job duplicated');
end $$;

\o
select 'offboarding: ok' as result;
rollback;
