-- Tenancy sweep. Always rolls back; run as postgres:  psql -v ON_ERROR_STOP=1 -f supabase/tests/tenancy.sql
-- Two schools, each with an admin, a staff member and a student and a row in nearly every table. Then:
--   1. every table and view in public, read as each of school A's three logins, shows no row of another school;
--   2. a new table or view must carry a school column or have a line in the map below (with its reason) or this fails;
--   3. every function authenticated can execute is called as A's admin with school B's ids, and must error,
--      return nothing of school B and leave every school B row unchanged.
-- Failures name the table or function that leaked.
\set ON_ERROR_STOP on
begin;
set local client_min_messages = warning;

create temp table ids (tag text, k text, v uuid, primary key (tag, k));
grant all on ids to public;
create function pg_temp.id(p_tag text, p_k text) returns uuid language sql as $$ select v from ids where tag = p_tag and k = p_k $$;
create function pg_temp.put(p_tag text, p_k text, p_v uuid) returns uuid language sql as $$
  insert into ids values (p_tag, p_k, p_v) on conflict (tag, k) do update set v = excluded.v returning v $$;

-- ===================================================================== fixtures

create function pg_temp.mk(p_tag text) returns void language plpgsql as $$
declare
  s uuid; adm uuid; stf uuid; stu uuid; ev uuid; sh uuid; sg uuid; se uuid; rm uuid; tm uuid; asg uuid; b uuid; u uuid; x uuid;
  m text := 'ten' || p_tag;
  v_ph text := case p_tag when 'a' then '+14155550201' else '+14155550202' end;
begin
  insert into public.schools (slug, name) values (m || '-' || substr(md5(random()::text), 1, 6), 'Tenancy ' || m) returning id into s;
  perform pg_temp.put(p_tag, 'school', s);
  insert into public.terms (school_id, name, starts_on, ends_on) values (s, 'T' || m, current_date - 100, current_date + 100) returning id into tm;
  -- logins
  perform pg_temp.put(p_tag, 'auth_admin', gen_random_uuid()); perform pg_temp.put(p_tag, 'auth_staff', gen_random_uuid());
  perform pg_temp.put(p_tag, 'auth_student', gen_random_uuid());
  insert into auth.users (id, aud, role, email) select pg_temp.id(p_tag, 'auth_' || r), 'authenticated', 'authenticated', r || '@' || m || '.invalid'
    from unnest(array['admin', 'staff', 'student']) r;
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, is_admin)
    values (s, pg_temp.id(p_tag, 'auth_admin'), 'admin@' || m || '.invalid', 'Admin ' || m, 'staff', 'active', true) returning id into adm;
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, is_admin)
    values (s, pg_temp.id(p_tag, 'auth_staff'), 'staff@' || m || '.invalid', 'Staff ' || m, 'staff', 'active', false) returning id into stf;
  insert into public.people (school_id, auth_user_id, email, full_name, role, grade)
    values (s, pg_temp.id(p_tag, 'auth_student'), 'student@' || m || '.invalid', 'Student ' || m, 'student', 10) returning id into stu;
  perform pg_temp.put(p_tag, 'admin', adm); perform pg_temp.put(p_tag, 'staff', stf); perform pg_temp.put(p_tag, 'student', stu);
  perform pg_temp.put(p_tag, 'term', tm);
  -- schedule and attendance
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by) values (s, 'Event ' || m, 'Gym', 'fixed', 2, adm) returning id into ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
    values (ev, s, now() + interval '2 days', now() + interval '2 days 1 hour', 5) returning id into sh;
  insert into public.signups (shift_id, person_id, slot) values (sh, stu, 'confirmed') returning id into sg;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method) values (sg, sh, stu, now(), 'teacher') returning id into se;
  perform pg_temp.put(p_tag, 'event', ev); perform pg_temp.put(p_tag, 'shift', sh); perform pg_temp.put(p_tag, 'signup', sg); perform pg_temp.put(p_tag, 'session', se);
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
    values (s, stu, 'manual', 3, 'seed ' || m, adm) returning id into x; perform pg_temp.put(p_tag, 'entry', x);
  insert into public.hours_requests (school_id, person_id, hours, description)
    values (s, stu, 1, 'request ' || m) returning id into x; perform pg_temp.put(p_tag, 'request', x);
  -- rooms and kiosks
  insert into public.rooms (school_id, name) values (s, 'Room ' || m) returning id into rm;
  perform pg_temp.put(p_tag, 'room', rm);
  insert into public.kiosk_devices (school_id, room_id, name, token_hash, secret)
    values (s, rm, 'Device ' || m, decode(md5(m), 'hex'), 'secret' || m) returning id into x; perform pg_temp.put(p_tag, 'device', x);
  insert into public.kiosk_pairings (code, school_id, room_id, name) values (substr(md5(m), 1, 6), s, rm, 'Pair ' || m);
  insert into public.kiosk_secrets (school_id, pin_hash) values (s, 'hash' || m) on conflict (school_id) do nothing;
  insert into public.room_posters (room_id, term_id, code) values (rm, tm, 'KKKK' || upper(p_tag)) on conflict do nothing;
  insert into public.scan_tickets (school_id, shift_id, room_id, method) values (s, sh, rm, 'poster_code');
  -- access, audit, batches
  insert into public.access_grants (school_id, person_id, capability, scope_kind, granted_by)
    values (s, stf, 'review', 'all', adm) returning id into x; perform pg_temp.put(p_tag, 'grant', x);
  insert into public.access_log (school_id, actor_id, target_id, action) values (s, adm, stf, 'grant');
  insert into public.settings_changes (school_id, key, old, new, changed_by) values (s, 'k' || m, '1', '2', adm);
  insert into public.batches (id, school_id, kind, created_by)
    values (gen_random_uuid(), s, 'review', adm) returning id into x; perform pg_temp.put(p_tag, 'batch', x);
  insert into public.batch_items (batch_id, signup_id) values (pg_temp.id(p_tag, 'batch'), sg);
  insert into public.schedule_batches (id, school_id, actor, kind)
    values (gen_random_uuid(), s, adm, 'edit') returning id into x; perform pg_temp.put(p_tag, 'sbatch', x);
  insert into public.schedule_edits (batch_id, school_id, actor, shift_id, op) values (pg_temp.id(p_tag, 'sbatch'), s, adm, sh, 'delete');
  insert into public.groups (school_id, name) values (s, 'Group ' || m) returning id into x; perform pg_temp.put(p_tag, 'group', x);
  insert into public.group_members (group_id, person_id, school_id, self_reported) values (x, stu, s, true);
  insert into public.location_presets (school_id, match, location) values (s, 'gym ' || m, 'Gym');
  insert into public.shift_templates (school_id, name, roles) values (s, 'Template ' || m, '[]');
  insert into public.import_runs (school_id, kind, source_sha256) values (s, 'sug', 'sha' || m) returning id into x; perform pg_temp.put(p_tag, 'run', x);
  insert into public.officer_actions (school_id, actor_id, action, shift_id) values (s, adm, 'check_in', sh) returning id into x; perform pg_temp.put(p_tag, 'oaction', x);
  insert into public.paper_scans (school_id, scanned_by, month) values (s, adm, date_trunc('month', current_date)::date) returning id into x; perform pg_temp.put(p_tag, 'scan', x);
  insert into public.staff_alerts (school_id, kind, person_id, shift_id, signup_id, reason) values (s, 'dropped_late', stu, sh, sg, 'alert ' || m) returning id into x; perform pg_temp.put(p_tag, 'alert', x);
  insert into public.checkout_proposals (school_id, session_id, signup_id, person_id, leave_at, reply) values (s, se, sg, stu, now(), 'reply ' || m) returning id into x; perform pg_temp.put(p_tag, 'proposal', x);
  insert into public.door_scans (item_id, shift_id, actor_id, result) values (gen_random_uuid(), sh, adm, '{}') returning item_id into x; perform pg_temp.put(p_tag, 'ditem', x);
  -- texts and push
  insert into public.outbound_messages (school_id, person_id, kind, body) values (s, stu, 'shift_note', 'Gatsby: ' || m);
  insert into public.person_sms (person_id, phone) values (stu, v_ph);
  insert into public.sms_codes (person_id, phone, code_hash, expires_at) values (stu, v_ph, 'h', now() + interval '1 hour');
  insert into public.push_subscriptions (person_id, endpoint, p256dh, auth) values (stu, 'https://push.invalid/' || m, 'p', 'a');
  insert into public.reminder_sends (signup_id, kind) values (sg, '24h');
  insert into public.scan_attempts (kind, person_id, ok) values ('ticket', stu, true);
  insert into public.pass_seeds (person_id, seed) values (stu, 'seed' || m) on conflict do nothing;
  -- canvas
  insert into public.canvas_assignments (school_id, term_id, canvas_course_id, name, hours_goal) values (s, tm, 7, 'Assignment ' || m, 40) returning id into asg;
  perform pg_temp.put(p_tag, 'assignment', asg);
  insert into public.canvas_links (person_id, school_id, canvas_user_id, matched_by) values (stu, s, case p_tag when 'a' then 91 else 92 end, 'email');
  insert into public.canvas_overrides (assignment_id, person_id, school_id, kind, reason, set_by) values (asg, stu, s, 'excused', 'why', adm);
  insert into public.canvas_push_batches (id, school_id, assignment_id, created_by, target_hours)
    values (gen_random_uuid(), s, asg, adm, 40) returning id into x; perform pg_temp.put(p_tag, 'cbatch', x);
  insert into public.canvas_pushes (school_id, assignment_id, person_id, hours, score) values (s, asg, stu, 3, 3);
end $$;

select pg_temp.mk('a'), pg_temp.mk('b');

-- ===================================================================== the map: how each table or view reaches its school
-- rel; key columns the expression needs (all granted to authenticated); expression over alias t returning the school id.
-- Tables with a school_id column are mapped automatically. sign_in_attempts is the one allow-listed table.
create temp table tmap (rel text primary key, keys text not null, expr text not null, reason text not null);
insert into tmap values
  ('schools', 'id', 't.id', 'the school itself'),
  ('memberships', 'auth_user_id', '(select x.school_id from public.people x where x.auth_user_id = t.auth_user_id)', 'a login reads its own memberships in every school it joined; resolved to the school it is active in'),
  ('batch_items', 'batch_id', '(select b.school_id from public.batches b where b.id = t.batch_id)', 'rows belong to their batch'),
  ('door_scans', 'shift_id', '(select x.school_id from public.shifts x where x.id = t.shift_id)', 'door scans belong to a shift'),
  ('person_sms', 'person_id', '(select x.school_id from public.people x where x.id = t.person_id)', 'private phone, keyed by person'),
  ('pass_seeds', 'person_id', '(select x.school_id from public.people x where x.id = t.person_id)', 'private seed, keyed by person'),
  ('push_subscriptions', 'person_id', '(select x.school_id from public.people x where x.id = t.person_id)', 'device endpoints, keyed by person'),
  ('sms_codes', 'person_id', '(select x.school_id from public.people x where x.id = t.person_id)', 'one-time codes, keyed by person'),
  ('scan_attempts', 'person_id', '(select x.school_id from public.people x where x.id = t.person_id)', 'throttle rows, keyed by person (null person: not a school row)'),
  ('reminder_sends', 'signup_id', '(select x.school_id from public.signups x where x.id = t.signup_id)', 'sent markers, keyed by signup'),
  ('room_posters', 'room_id', '(select x.school_id from public.rooms x where x.id = t.room_id)', 'posters belong to a room'),
  ('shift_secrets', 'shift_id', '(select x.school_id from public.shifts x where x.id = t.shift_id)', 'door secrets belong to a shift'),
  ('check_word_misses', 'shift_id', '(select x.school_id from public.shifts x where x.id = t.shift_id)', 'wrong check-in word taps belong to a shift'),
  ('my_shift_outcomes', 'signup_id', '(select x.school_id from public.signups x where x.id = t.signup_id)', 'view over a signup'),
  ('signup_clashes', 'person_id', '(select x.school_id from public.people x where x.id = t.person_id)', 'view over a person');
-- allow-list: no school at all, and no authenticated read
insert into tmap values ('sign_in_attempts', '', 'null', 'ALLOW-LIST: keyed by email and ip hash for throttling, not readable by authenticated, owned by no school');
insert into tmap values ('sms_stops', '', 'null', 'ALLOW-LIST: salted hashes of numbers that said STOP, no person and no school, not readable by authenticated');

-- every table and view in public is covered, or this names the newcomer
do $$
declare r record; v_missing text := '';
begin
  for r in select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') loop
    if exists (select 1 from pg_attribute a where a.attrelid = ('public.' || quote_ident(r.relname))::regclass and a.attname = 'school_id' and not a.attisdropped) then
      insert into tmap values (r.relname, 'school_id', 't.school_id', 'school_id column') on conflict do nothing;
    elsif not exists (select 1 from tmap where rel = r.relname) then
      v_missing := v_missing || ' ' || r.relname;
    end if;
  end loop;
  if v_missing <> '' then
    raise exception 'tenancy: table or view without a school column or a tmap line (add one with its reason):%', v_missing;
  end if;
end $$;

-- ===================================================================== sweep 1: tables and views, three logins

create function pg_temp.login(p_auth uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_auth)::text, true);
  perform set_config('request.jwt.claim.sub', p_auth::text, true);
  set local role authenticated;
end $$;

-- reads every mapped table and view as one login; raises on any row outside p_school; returns its own rows seen
create function pg_temp.sweep(p_auth uuid, p_school uuid, p_label text) returns bigint language plpgsql as $$
declare r record; v_n bigint; v_seen bigint; v_total bigint := 0; v_cols text;
begin
  for r in select * from tmap where keys <> '' order by rel loop
    -- the columns this login may read: the keys, or skip the table (nothing to resolve) when one is withheld
    select string_agg(quote_ident(k), ', ') into v_cols from unnest(string_to_array(r.keys, ', ')) k
     where has_column_privilege('authenticated', ('public.' || quote_ident(r.rel))::regclass, k, 'select');
    drop table if exists pg_temp.vis;
    perform pg_temp.login(p_auth);
    begin
      execute format('create temp table vis as select %s from public.%I', coalesce(v_cols, '1 as one'), r.rel);
    exception when insufficient_privilege then
      reset role; continue;
    end;
    reset role;
    execute 'select count(*) from pg_temp.vis' into v_seen;
    if v_cols is distinct from r.keys then
      if v_seen > 0 then raise exception 'tenancy: % is readable as % but its key columns (%) are not granted, so the sweep cannot resolve its school', r.rel, p_label, r.keys; end if;
      continue;
    end if;
    execute format('select count(*) from pg_temp.vis t where %s is distinct from %L', r.expr, p_school) into v_n;
    if v_n > 0 then
      raise exception 'tenancy leak: % shows % row(s) of another school to %', r.rel, v_n, p_label;
    end if;
    v_total := v_total + v_seen;
  end loop;
  return v_total;
end $$;

do $$
declare who text; v_total bigint := 0;
begin
  foreach who in array array['admin', 'staff', 'student'] loop
    v_total := v_total + pg_temp.sweep(pg_temp.id('a', 'auth_' || who), pg_temp.id('a', 'school'), 'school A''s ' || who);
  end loop;
  -- the sweep must have seen A's own rows, or it proves nothing
  if v_total < 40 then raise exception 'tenancy: the sweep only saw % own rows over three logins; the fixture or the login is broken', v_total; end if;
end $$;
select 'tables and views: no other-school rows: ok';

-- a login with a membership in both schools reads only its active school, before and after switch_school
do $$
declare
  v_l uuid := gen_random_uuid(); v_pa uuid; v_pb uuid; v_n bigint;
begin
  insert into auth.users (id, aud, role, email) values (v_l, 'authenticated', 'authenticated', 'both@tenboth.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, grade)
    values (pg_temp.id('a', 'school'), v_l, 'both@a.tenboth.invalid', 'Both in A', 'student', 10) returning id into v_pa;
  insert into public.people (school_id, email, full_name, role, grade)
    values (pg_temp.id('b', 'school'), 'both@b.tenboth.invalid', 'Both in B', 'student', 10) returning id into v_pb;
  insert into public.memberships (auth_user_id, school_id, person_id) values (v_l, pg_temp.id('b', 'school'), v_pb) on conflict do nothing;
  if (select count(*) from public.memberships where auth_user_id = v_l) <> 2 then raise exception 'tenancy: the two-school login should hold two memberships'; end if;

  v_n := pg_temp.sweep(v_l, pg_temp.id('a', 'school'), 'a two-school login active in school A');
  if v_n < 1 then raise exception 'tenancy: the two-school login saw none of school A'; end if;

  perform pg_temp.login(v_l);
  select count(*) into v_n from public.memberships where auth_user_id <> v_l;
  if v_n > 0 then raise exception 'tenancy leak: memberships shows another login''s rows to a two-school login'; end if;
  perform public.switch_school(pg_temp.id('b', 'school'));
  reset role;
  v_n := pg_temp.sweep(v_l, pg_temp.id('b', 'school'), 'a two-school login active in school B');
  if v_n < 1 then raise exception 'tenancy: the two-school login saw none of school B after switching'; end if;
end $$;
select 'two-school login: only the active school: ok';

-- the allow-listed table is not readable by a signed-in login either
do $$
begin
  perform pg_temp.login(pg_temp.id('a', 'auth_admin'));
  begin
    perform 1 from public.sign_in_attempts limit 1;
    reset role; raise exception 'tenancy: sign_in_attempts became readable by authenticated';
  exception when insufficient_privilege then reset role; end;
end $$;

-- ===================================================================== sweep 2: functions called as A's admin with B's ids

-- Skipped on purpose; each line says why.
create temp table fnskip (fn text primary key, reason text not null);
insert into fnskip values
  ('term_for', 'returns an opaque term id for any school id and is used by views and policies; it carries no data. Candidate to revoke from authenticated in a follow-up'),
  ('my_pass_seed', 'no school argument: returns the caller''s own seed'),
  ('claim_person', 'binds the caller''s login to a roster row by their own email, takes no id'),
  ('sign_in_check', 'throttle and roster check keyed by an email the caller supplies, runs before any school is known'),
  ('log_expired_access', 'maintenance sweep across schools run by cron; takes no school argument'),
  ('set_sms_opt_in', 'acts on the caller''s own person only'),
  ('start_phone_verify', 'acts on the caller''s own person only'),
  ('confirm_phone_code', 'acts on the caller''s own person only'),
  ('sms_opt_out', 'acts on the caller''s own person only'),
  ('request_hours', 'acts on the caller''s own person only'),
  ('update_school_setting', 'acts on the caller''s own school only (no id)'),
  ('set_kiosk_pin', 'acts on the caller''s own school only (no id)'),
  ('change_kiosk_pin', 'acts on the caller''s own school only (no id)'),
  ('save_location_presets', 'acts on the caller''s own school only (no id)');

-- which of school B's ids fills a uuid argument, from its name
create function pg_temp.pick(p_fn text, p_arg text) returns text language sql as $$
  select case
    when p_arg = 'p_batch' then 'cbatch' when p_arg = 'p_new' then 'fresh'
    when p_arg = 'p_item_id' then 'ditem' when p_arg = 'p_scope_id' then 'event'
    when p_arg = 'p_run' then 'run' when p_arg = 'p_scan_id' then 'scan' when p_arg = 'p_ids' then 'oaction'
    when p_arg = 'p_id' then case when p_fn ~ 'alert' then 'alert' else 'proposal' end
    when p_arg ~ '^p_batch(_id)?$' then case when p_fn ~ 'schedule' then 'sbatch' else 'batch' end
    when p_arg ~ 'shift' then 'shift' when p_arg ~ 'signup' then 'signup' when p_arg ~ 'session' then 'session'
    when p_arg ~ 'entry' then 'entry' when p_arg ~ 'request' then 'request' when p_arg ~ 'room' then 'room'
    when p_arg ~ 'device' then 'device' when p_arg ~ 'assignment' then 'assignment' when p_arg ~ 'term' then 'term'
    when p_arg ~ 'school' then 'school' when p_arg ~ 'event' then 'event' when p_arg ~ 'grant' then 'grant'
    when p_arg ~ 'group' then 'group'
    when p_arg ~ 'person' then 'student'
    else 'school' end
$$;

create function pg_temp.bids() returns text language sql as $$ select string_agg(v::text, '|') from ids where tag = 'b' $$;

-- one value per argument type; uuids come from school B
create function pg_temp.lit(p_fn text, p_arg text, p_type text) returns text language plpgsql as $$
declare v_k text := pg_temp.pick(p_fn, coalesce(p_arg, ''));
begin
  if p_type in ('uuid', 'uuid[]') and v_k = 'school' and p_arg !~ 'school' then
    raise exception 'tenancy: argument % of %() has no school B id mapped in pg_temp.pick, so the probe would pass on not-found', p_arg, p_fn;
  end if;
  return case p_type
    when 'uuid' then case when v_k = 'fresh' then format('%L::uuid', gen_random_uuid()) else format('%L::uuid', coalesce((select v from ids where tag = 'b' and ids.k = v_k), pg_temp.id('b', 'school'))) end
    when 'uuid[]' then format('array[%L]::uuid[]', coalesce((select v from ids where tag = 'b' and ids.k = case when p_arg ~ 'person' then 'student' else v_k end), pg_temp.id('b', 'school')))
    when 'text' then '''x''' when 'text[]' then 'array[''x'']' when 'date' then 'current_date' when 'date[]' then 'array[current_date]'
    when 'boolean' then 'false' when 'numeric' then '1' when 'integer' then '1' when 'smallint' then '1::smallint' when 'bigint' then '1'
    when 'smallint[]' then 'array[1]::smallint[]' when 'jsonb' then '''[]''::jsonb' when 'timestamp with time zone' then 'now()'
    when 'time without time zone' then '''09:00''::time' else null end;
end $$;

-- fingerprint of every school B row (as postgres), to catch a write
create function pg_temp.bprint() returns text language plpgsql as $$
declare r record; v text; o text := '';
begin
  for r in select * from tmap where keys <> '' and rel not in ('my_shift_outcomes', 'signup_clashes', 'person_hours', 'person_term_hours', 'recent_locations') order by rel loop
    execute format('select coalesce(md5(string_agg(t::text, '''' order by t::text)), '''') from public.%I t where %s = %L', r.rel, r.expr, pg_temp.id('b', 'school')) into v;
    o := o || v;
  end loop;
  return md5(o);
end $$;

do $$
declare
  f record; v_args text; v_ok boolean; v_before text; v_after text; v_json jsonb; v_hit text; v_err text; v_called integer := 0; v_skipped integer := 0;
  v_bids text := pg_temp.bids(); v_leaks text := '';
begin
  for f in
    select p.oid, p.proname, p.prosecdef as secdef, pg_get_function_identity_arguments(p.oid) as sig,
           coalesce(p.proargnames, array[]::text[]) as names, string_to_array(p.proargtypes::text, ' ')::oid[] as types
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
       and has_function_privilege('authenticated', p.oid, 'execute')
     order by p.proname, p.oid
  loop
    if exists (select 1 from fnskip where fn = f.proname) then v_skipped := v_skipped + 1; continue; end if;
    if f.proname ~ '^_' and not f.secdef then v_skipped := v_skipped + 1; continue; end if; -- plain helper (policy and view plumbing); a SECURITY DEFINER one is probed like any RPC
    v_ok := true; v_args := '';
    for i in 1 .. coalesce(array_length(f.types, 1), 0) loop
      declare t text := format_type(f.types[i], null); l text := pg_temp.lit(f.proname, f.names[i], t);
      begin
        if l is null then v_ok := false; raise notice 'tenancy: cannot probe %(%): no value for type %', f.proname, f.sig, t; exit; end if;
        v_args := v_args || case when i > 1 then ', ' else '' end || l;
      end;
    end loop;
    if not v_ok then raise exception 'tenancy: function %(%) takes an argument type the sweep cannot fill; add a case to pg_temp.lit or a line to fnskip', f.proname, f.sig; end if;

    v_before := pg_temp.bprint(); v_hit := null; v_err := null;
    begin
      perform pg_temp.login(pg_temp.id('a', 'auth_admin'));
      execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from (select * from public.%I(%s)) x', f.proname, v_args) into v_json;
      reset role;
      if v_json::text ~ v_bids or v_json::text ~* 'tenb' then v_hit := 'returned school B data: ' || left(v_json::text, 200); end if;
      v_after := pg_temp.bprint();
      if v_after <> v_before then v_hit := coalesce(v_hit, 'changed school B rows'); end if;
      raise exception 'TNPRB|%', coalesce(v_hit, '') using errcode = 'P0777';
    exception when sqlstate 'P0777' then
      v_hit := nullif(split_part(sqlerrm, '|', 2), '');
    when others then
      v_err := sqlerrm; v_hit := null;
    end;
    reset role;
    v_called := v_called + 1;
    if v_hit is not null then
      v_leaks := v_leaks || format(E'\n  %s(%s): %s', f.proname, f.sig, v_hit);
    end if;
  end loop;
  if v_leaks <> '' then raise exception 'tenancy leak: functions called as school A''s admin with school B ids touched school B:%', v_leaks; end if;
  if v_called < 60 then raise exception 'tenancy: only % functions were probed (% skipped); the sweep lost its list', v_called, v_skipped; end if;
  raise notice 'tenancy: % functions probed, % skipped', v_called, v_skipped;
end $$;
select 'functions: nothing of school B returned or changed: ok';

-- clear_canvas_override: A's admin clearing B's override (or mixing A's assignment with B's person) changes nothing
-- of B's; clearing A's own override still works
do $$
declare v_before text; v_n bigint;
begin
  v_before := pg_temp.bprint();
  perform pg_temp.login(pg_temp.id('a', 'auth_admin'));
  perform public.clear_canvas_override(pg_temp.id('b', 'assignment'), pg_temp.id('b', 'student'));
  perform public.clear_canvas_override(pg_temp.id('a', 'assignment'), pg_temp.id('b', 'student'));
  perform public.clear_canvas_override(pg_temp.id('b', 'assignment'), pg_temp.id('a', 'student'));
  reset role;
  if pg_temp.bprint() <> v_before then raise exception 'tenancy leak: clear_canvas_override changed school B rows'; end if;
  select count(*) into v_n from public.canvas_overrides where school_id = pg_temp.id('b', 'school');
  if v_n <> 1 then raise exception 'tenancy leak: clear_canvas_override deleted school B''s override (% left)', v_n; end if;
  perform pg_temp.login(pg_temp.id('a', 'auth_admin'));
  perform public.clear_canvas_override(pg_temp.id('a', 'assignment'), pg_temp.id('a', 'student'));
  reset role;
  if exists (select 1 from public.canvas_overrides where school_id = pg_temp.id('a', 'school')) then
    raise exception 'clear_canvas_override did not clear the caller''s own override'; end if;
end $$;
select 'clear_canvas_override: school B untouched, own school cleared: ok';

rollback;
