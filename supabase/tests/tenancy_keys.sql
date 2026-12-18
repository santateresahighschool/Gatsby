-- Tenancy and keys test (migration 20270104110000_tenancy_keys). Always rolls back; run as postgres:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/tenancy_keys.sql
-- Each section fails on the old migrations: import keys were global, any signed-in caller of schools_update could
-- be the only gate on the network ranges, and a STOP opted out every person sharing a number.
\set ON_ERROR_STOP on
begin;

create temp table fx (k text primary key, v uuid not null);
grant all on fx to public;
create function pg_temp.f(p_key text) returns uuid language sql as $$ select v from fx where k = p_key $$;

-- two schools with the terms import_apply wants, an admin each, and the same plan keys in both
create function pg_temp.mkschool(p_tag text) returns void language plpgsql as $$
declare v_s uuid; v_u uuid := gen_random_uuid(); v_a uuid; v_n uuid; v_ns uuid := gen_random_uuid();
begin
  insert into public.schools (slug, name) values ('tk-' || p_tag || '-' || substr(md5(random()::text), 1, 6), 'TK ' || p_tag) returning id into v_s;
  insert into public.terms (school_id, name, starts_on, ends_on) values
    (v_s, 'Fall 2026', date '2026-07-21', date '2026-12-17'), (v_s, 'Spring 2027', date '2026-12-18', date '2027-06-30');
  insert into auth.users (id, aud, role, email) values (v_u, 'authenticated', 'authenticated', 'admin@' || p_tag || '.tk.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, is_admin)
    values (v_s, v_u, 'admin@' || p_tag || '.tk.invalid', 'Admin ' || p_tag, 'staff', 'active', true) returning id into v_a;
  insert into auth.users (id, aud, role, email) values (v_ns, 'authenticated', 'authenticated', 'staff@' || p_tag || '.tk.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, is_admin)
    values (v_s, v_ns, 'staff@' || p_tag || '.tk.invalid', 'Staff ' || p_tag, 'staff', 'active', false) returning id into v_n;
  insert into fx values ('school_' || p_tag, v_s), ('admin_' || p_tag, v_a), ('auth_admin_' || p_tag, v_u),
                        ('staff_' || p_tag, v_n), ('auth_staff_' || p_tag, v_ns);
end $$;

create function pg_temp.mkplan(p_tag text) returns jsonb language sql as $$
  select jsonb_build_object('version', 1, 'actor_email', 'admin@' || p_tag || '.tk.invalid', 'links', '[]'::jsonb,
    'people', jsonb_build_array(jsonb_build_object('key', 's1', 'email', 's1@' || p_tag || '.tk.invalid', 'full_name', 'Student ' || p_tag,
                                                    'role', 'student', 'status', 'active', 'grade', 10)),
    'events', jsonb_build_array(jsonb_build_object('key', 'e1', 'title', 'Import ' || p_tag, 'audience', 'students', 'fixed_hours', 2)),
    'shifts', jsonb_build_array(jsonb_build_object('key', 'h1', 'event_key', 'e1', 'starts_local', '2026-09-10 15:00',
                                                    'ends_local', '2026-09-10 17:00', 'capacity', 6)),
    'signups', jsonb_build_array(jsonb_build_object('key', 'g1', 'shift_key', 'h1', 'person_key', 's1', 'created_at', '2026-09-01T12:00:00Z',
                                                     'reviewed', true, 'hours', 2, 'assigner_key', 's1')),
    'entries', jsonb_build_array(jsonb_build_object('key', 'n1', 'person_key', 's1', 'hours', 3, 'reason', 'Grant ' || p_tag,
                                                     'effective_local', '2026-10-15 12:00', 'assigner_key', 's1')))
$$;

create function pg_temp.counts(p_school uuid) returns text language sql as $$
  select concat_ws(',',
    (select count(*) from public.people where school_id = p_school and import_key is not null),
    (select count(*) from public.events where school_id = p_school and import_key is not null),
    (select count(*) from public.shifts where school_id = p_school and import_key is not null),
    (select count(*) from public.signups where school_id = p_school and import_key is not null),
    (select count(*) from public.hours_entries where school_id = p_school and import_key is not null))
$$;

select pg_temp.mkschool('a'); select pg_temp.mkschool('b');
select set_config('request.jwt.claim.role', 'service_role', true);

-- ===================================================================== 1. the same keys in two schools

do $$
declare v_a uuid; v_b uuid; v_sa uuid := pg_temp.f('school_a'); v_sb uuid := pg_temp.f('school_b'); v_rep jsonb; v_before text;
begin
  insert into public.import_runs (school_id, kind, source_sha256, plan) values (v_sa, 'sug', 'tk-a', pg_temp.mkplan('a')) returning id into v_a;
  insert into public.import_runs (school_id, kind, source_sha256, plan) values (v_sb, 'sug', 'tk-b', pg_temp.mkplan('b')) returning id into v_b;
  perform public.import_apply(v_a);
  v_rep := public.import_apply(v_b);
  if pg_temp.counts(v_sa) <> '1,1,1,1,2' then raise exception 'school A import rows: %', pg_temp.counts(v_sa); end if;
  if pg_temp.counts(v_sb) <> '1,1,1,1,2' then
    raise exception 'school B import skipped keys school A holds (import_key is not unique per school): %, report %', pg_temp.counts(v_sb), v_rep;
  end if;
  if (select count(*) from public.signups g join public.shifts s on s.id = g.shift_id where g.import_key = 'g1' and g.school_id = s.school_id) <> 2
     then raise exception 'each school should own its own g1 signup on its own h1 shift'; end if;
  if (select count(*) from public.hours_entries h join public.signups g on g.id = h.signup_id
       where h.import_key = 'g1' and g.school_id = h.school_id) <> 2 then raise exception 'shift entries joined the other school''s signup'; end if;

  -- re-running either import is still a no-op
  v_before := pg_temp.counts(v_sa) || '|' || pg_temp.counts(v_sb);
  v_rep := public.import_apply(v_b);
  if (v_rep #>> '{events,inserted}')::int + (v_rep #>> '{shifts,inserted}')::int + (v_rep #>> '{signups,inserted}')::int
     + (v_rep #>> '{shift_entries,inserted}')::int + (v_rep #>> '{grant_entries,inserted}')::int <> 0 then raise exception 'rerun B inserted: %', v_rep; end if;
  perform public.import_apply(v_a);
  if pg_temp.counts(v_sa) || '|' || pg_temp.counts(v_sb) <> v_before then raise exception 'rerun changed counts: % -> %', v_before, pg_temp.counts(v_sa) || '|' || pg_temp.counts(v_sb); end if;

  -- inside one school a key is still unique
  begin
    insert into public.events (school_id, title, credit_rule, fixed_hours, import_key) values (v_sa, 'dup', 'fixed', 1, 'e1');
    raise exception 'a duplicate key inside one school was accepted';
  exception when unique_violation then null; end;
end $$;
select 'import keys per school: ok';

-- ===================================================================== 2. only an admin changes the network ranges

create function pg_temp.as_user(p_auth uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_auth)::text, true);
  perform set_config('request.jwt.claim.sub', p_auth::text, true);
  set local role authenticated;
end $$;

do $$
declare v_s uuid := pg_temp.f('school_a'); v_n integer; v_err text;
begin
  -- an admin changes them
  perform pg_temp.as_user(pg_temp.f('auth_admin_a'));
  update public.schools set network_cidrs = array['10.1.0.0/16']::cidr[] where id = v_s;
  get diagnostics v_n = row_count;
  reset role;
  if v_n <> 1 or (select network_cidrs from public.schools where id = v_s) <> array['10.1.0.0/16']::cidr[] then
    raise exception 'an admin could not change network_cidrs'; end if;

  -- a non-admin changes nothing under the real policy (row_count 0, value kept)
  perform pg_temp.as_user(pg_temp.f('auth_staff_a'));
  update public.schools set network_cidrs = array['10.9.0.0/16']::cidr[] where id = v_s;
  get diagnostics v_n = row_count;
  reset role;
  if v_n <> 0 or (select network_cidrs from public.schools where id = v_s) <> array['10.1.0.0/16']::cidr[] then
    raise exception 'a non-admin changed network_cidrs through schools_update'; end if;

  -- and if the policy ever let a non-admin through, the trigger names the refusal
  create policy tk_loose on public.schools for update to authenticated using (true) with check (true);
  perform pg_temp.as_user(pg_temp.f('auth_staff_a'));
  begin
    update public.schools set network_cidrs = array['10.9.0.0/16']::cidr[] where id = v_s;
    v_err := null;
  exception when others then v_err := sqlerrm; end;
  reset role;
  if v_err is distinct from 'network_admin_only' then raise exception 'non-admin network_cidrs update: got %, want network_admin_only', coalesce(v_err, 'no error'); end if;
  -- other columns stay editable for that same non-admin
  perform pg_temp.as_user(pg_temp.f('auth_staff_a'));
  update public.schools set hours_goal = 31 where id = v_s;
  reset role;
  if (select hours_goal from public.schools where id = v_s) <> 31 then raise exception 'the trigger blocked an unrelated column'; end if;
  drop policy tk_loose on public.schools;

  -- postgres (and the service role, which is not authenticated) are not signed-in callers
  update public.schools set network_cidrs = array['10.2.0.0/16']::cidr[] where id = v_s;
  if (select network_cidrs from public.schools where id = v_s) <> array['10.2.0.0/16']::cidr[] then raise exception 'postgres could not set network_cidrs'; end if;
end $$;
select 'network ranges admin only: ok';

-- ===================================================================== 3. STOP reaches the person last texted

do $$
declare
  v_a uuid; v_b uuid; v_c uuid; v_d uuid; v_ph constant text := '+14155550177'; v_ph2 constant text := '+14155550188'; v_ph3 constant text := '+14155550199'; v_ph4 constant text := '+14155550166'; v_r text;
  v_e uuid; v_f uuid; v_g uuid; v_h uuid;
begin
  insert into public.people (school_id, email, full_name, role, grade) values (pg_temp.f('school_a'), 'pa@a.tk.invalid', 'Phone A', 'student', 10) returning id into v_a;
  insert into public.people (school_id, email, full_name, role, grade) values (pg_temp.f('school_b'), 'pb@b.tk.invalid', 'Phone B', 'student', 10) returning id into v_b;
  insert into public.people (school_id, email, full_name, role, grade) values (pg_temp.f('school_a'), 'pc@a.tk.invalid', 'Phone C', 'student', 10) returning id into v_c;
  insert into public.people (school_id, email, full_name, role, grade) values (pg_temp.f('school_b'), 'pd@b.tk.invalid', 'Phone D', 'student', 10) returning id into v_d;
  insert into public.person_sms (person_id, phone, sms_opt_in_at, phone_confirmed_at) values
    (v_a, v_ph, now(), now()), (v_b, v_ph, now(), now()), (v_c, v_ph2, now(), now()), (v_d, v_ph2, now(), now());
  -- B was texted earlier and A most recently; each also has one text still queued
  insert into public.outbound_messages (school_id, person_id, kind, body, status, sent_at, created_at) values
    (pg_temp.f('school_b'), v_b, 'shift_note', 'Gatsby: earlier text', 'sent', now() - interval '2 hours', now() - interval '2 hours'),
    (pg_temp.f('school_a'), v_a, 'shift_note', 'Gatsby: newest text', 'sent', now() - interval '10 minutes', now() - interval '10 minutes'),
    (pg_temp.f('school_a'), v_a, 'shift_note', 'Gatsby: queued A', 'queued', null, now()),
    (pg_temp.f('school_b'), v_b, 'shift_note', 'Gatsby: queued B', 'queued', null, now());

  v_r := public.sms_inbound(v_ph, 'STOP');
  if v_r <> 'stop' then raise exception 'STOP replied %', v_r; end if;
  if exists (select 1 from public.person_sms where person_id = v_a) then raise exception 'STOP after texting A did not delete A''s number'; end if;
  if not exists (select 1 from public.person_sms where person_id = v_b) then raise exception 'STOP after texting A deleted B''s number in another school'; end if;
  if (select status from public.outbound_messages where body = 'Gatsby: queued A') <> 'canceled'
     or (select status from public.outbound_messages where body = 'Gatsby: queued B') <> 'canceled' then raise exception 'STOP left a text queued to the stopped number'; end if;
  -- the number said STOP, so B's queued text is canceled too (the carrier would drop it), but B's own number row stays

  v_r := public.sms_inbound(v_ph, 'START');
  if exists (select 1 from public.person_sms where person_id = v_a) then raise exception 'START put a number back that nobody entered'; end if;

  -- nobody texted yet: STOP deletes every holder's number, START brings none back
  perform public.sms_inbound(v_ph2, 'STOP');
  if (select count(*) from public.person_sms where phone = v_ph2) <> 0 then raise exception 'STOP with no text on record should delete every holder''s number'; end if;
  perform public.sms_inbound(v_ph2, 'START');
  if (select count(*) from public.person_sms where phone = v_ph2) <> 0 then raise exception 'START with no text on record must not bring a number back'; end if;

  -- B just got a verification code for a shared number while A has an older text: STOP is B's alone
  insert into public.people (school_id, email, full_name, role, grade) values (pg_temp.f('school_a'), 'pe@a.tk.invalid', 'Phone E', 'student', 10) returning id into v_e;
  insert into public.people (school_id, email, full_name, role, grade) values (pg_temp.f('school_b'), 'pf@b.tk.invalid', 'Phone F', 'student', 10) returning id into v_f;
  insert into public.person_sms (person_id, phone, sms_opt_in_at, phone_confirmed_at) values (v_e, v_ph3, now(), now()), (v_f, v_ph3, now(), now());
  insert into public.outbound_messages (school_id, person_id, kind, body, status, sent_at, created_at)
    values (pg_temp.f('school_a'), v_e, 'shift_note', 'Gatsby: older A', 'sent', now() - interval '3 days', now() - interval '3 days');
  insert into public.sms_codes (person_id, phone, code_hash, expires_at, sent_at) values (v_f, v_ph3, 'h', now() + interval '10 minutes', now() - interval '1 minute');
  perform public.sms_inbound(v_ph3, 'STOP');
  if exists (select 1 from public.person_sms where person_id = v_f) then raise exception 'STOP after B''s code did not delete B''s number'; end if;
  if not exists (select 1 from public.person_sms where person_id = v_e) then raise exception 'STOP after B''s code deleted A''s number'; end if;

  -- a text or code older than 30 days is no recent text: STOP deletes every holder's number, START brings none back
  insert into public.people (school_id, email, full_name, role, grade) values (pg_temp.f('school_a'), 'pg@a.tk.invalid', 'Phone G', 'student', 10) returning id into v_g;
  insert into public.people (school_id, email, full_name, role, grade) values (pg_temp.f('school_b'), 'ph@b.tk.invalid', 'Phone H', 'student', 10) returning id into v_h;
  insert into public.person_sms (person_id, phone, sms_opt_in_at, phone_confirmed_at) values (v_g, v_ph4, now(), now()), (v_h, v_ph4, now(), now());
  insert into public.outbound_messages (school_id, person_id, kind, body, status, sent_at, created_at)
    values (pg_temp.f('school_a'), v_g, 'shift_note', 'Gatsby: stale A', 'sent', now() - interval '31 days', now() - interval '31 days');
  insert into public.sms_codes (person_id, phone, code_hash, expires_at, sent_at) values (v_h, v_ph4, 'h', now() - interval '40 days', now() - interval '40 days');
  perform public.sms_inbound(v_ph4, 'STOP');
  if (select count(*) from public.person_sms where phone = v_ph4) <> 0 then raise exception 'STOP with only stale texts should delete every holder''s number'; end if;
  perform public.sms_inbound(v_ph4, 'START');
  if (select count(*) from public.person_sms where phone = v_ph4) <> 0 then raise exception 'START with only stale texts must not bring a number back'; end if;
end $$;
select 'STOP reaches the person last texted: ok';

rollback;
