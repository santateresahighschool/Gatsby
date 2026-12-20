-- Calendar data layer test (migration 20261230140000_schedule, ADR 0036). Self-asserting, builds its own school,
-- always rolls back:
--   psql "$DB_URL" -f supabase/tests/schedule.sql
-- Addresses end in @pilot-test.invalid and phones are 555 numbers; nothing here sends, it only reads the outbox.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
create temp table tok (k text primary key, v timestamptz not null);
create temp table snap (k text primary key, v jsonb not null);
grant all on res, fx, tok, snap to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void
language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

create function pg_temp.f(p_key text) returns uuid language plpgsql as $$
declare r uuid;
begin
  select x.v into r from fx x where x.k = p_key;
  if r is null then raise exception 'fx key missing: %', p_key; end if;
  return r;
end $$;

create function pg_temp.put(p_key text, p_val uuid) returns uuid language sql as $$
  insert into fx (k, v) values (p_key, p_val) on conflict (k) do update set v = excluded.v returning v
$$;

create function pg_temp.sub(p_sql text) returns text language plpgsql as $$
declare r record; s text := p_sql;
begin
  for r in select k, v from fx order by length(k) desc loop
    s := replace(s, '{' || r.k || '}', quote_literal(r.v::text) || '::uuid');
  end loop;
  return s;
end $$;

create function pg_temp.val(p_sql text) returns text language plpgsql as $$
declare r text;
begin execute pg_temp.sub(p_sql) into r; return r; end $$;

create function pg_temp.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.val(p_sql);
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'null') || ', want ' || coalesce(p_expected, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create function pg_temp.errs(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  begin execute pg_temp.sub(p_sql); r := null; exception when others then r := sqlerrm; end;
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'no error') || ', want ' || coalesce(p_expected, 'no error'));
end $$;

create function pg_temp.as_(p_key text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_key))::text, true);
  set local role authenticated;
end $$;

create function pg_temp.back() returns void language plpgsql as $$
begin reset role; end $$;

create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_phone text default null) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@pilot-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@pilot-test.invalid', 'Sched ' || upper(p_key), p_role, 'active',
          case when p_role = 'student' then 10 end)
  returning id into v_id;
  if p_phone is not null then
    insert into public.person_sms (person_id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version)
    values (v_id, p_phone, now(), 'test', 'v1');
  end if;
  perform pg_temp.put(p_key, v_id);
  perform pg_temp.put('a_' || p_key, v_auth);
end $$;

-- The shift's current edit token, kept as the raw value so the comparison keeps its microseconds.
create function pg_temp.tk(p_key text, p_shift text) returns void language sql as $$
  insert into tok (k, v) select p_key, s.updated_at from public.shifts s where s.id = pg_temp.f(p_shift)
  on conflict (k) do update set v = excluded.v
$$;

-- One edit item as jsonb, token included when named.
create function pg_temp.item(p_shift text, p_tok text, p_extra jsonb) returns jsonb language sql as $$
  select jsonb_build_object('shift_id', pg_temp.f(p_shift))
         || case when p_tok is null then '{}'::jsonb
                 else jsonb_build_object('expected_updated_at', (select v from tok where k = p_tok)) end
         || p_extra
$$;

create function pg_temp.local(p_shift text) returns text language sql as $$
  select to_char(s.starts_at at time zone 'America/Los_Angeles', 'YYYY-MM-DD HH24:MI') || '-' ||
         to_char(s.ends_at at time zone 'America/Los_Angeles', 'HH24:MI')
    from public.shifts s where s.id = pg_temp.f(p_shift)
$$;

create function pg_temp.queued(p_shift text) returns text language sql as $$
  select count(*)::text from public.outbound_messages
   where shift_id = pg_temp.f(p_shift) and kind = 'shift_changed' and status = 'queued'
$$;

-- ===================================================================== fixtures

do $$
declare v_t uuid;
begin
  insert into public.schools (slug, name, timezone, no_school_dates, minimum_days)
  values ('sched-' || substr(md5(random()::text), 1, 10), 'Schedule Test School', 'America/Los_Angeles',
          array['2027-01-19']::date[], array['2027-01-27']::date[])
  returning id into v_t;
  perform pg_temp.put('T', v_t);
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_t, 'Spring', '2027-01-05', '2027-06-04');
  perform pg_temp.mkp('t1', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('t1');
  perform pg_temp.mkp('t2', v_t, 'staff');
  perform pg_temp.mkp('s1', v_t, 'student', '+15555550101');
  perform pg_temp.mkp('s2', v_t, 'student', '+15555550102');
  perform pg_temp.mkp('s3', v_t, 'student');
end $$;

-- ===================================================================== location presets

select pg_temp.eq('presets: a new school is seeded with the four defaults',
  $q$select string_agg(match || '>' || location, ',' order by position) from public.location_presets where school_id = {T}$q$,
  'basketball>Gym,badminton>Gym,volleyball>Gym,football>Football Field');
select pg_temp.val($q$select public._seed_location_presets({T})::text$q$);
select pg_temp.eq('presets: seeding again adds nothing', $q$select count(*)::text from public.location_presets where school_id = {T}$q$, '4');

select pg_temp.as_('t1');
select pg_temp.eq('presets: save replaces the list, first match wins, blanks dropped',
  $q$select string_agg(match || '>' || location, ',' order by position) from public.save_location_presets(
     '[{"match":"Wrestling","location":"Small Gym"},{"match":"wrestling","location":"Other"},{"match":" ","location":"x"},{"match":"basketball","location":"Gym"}]')$q$,
  'Wrestling>Small Gym,basketball>Gym');
select pg_temp.as_('s1');
select pg_temp.errs('presets: a student cannot save', $q$select count(*) from public.save_location_presets('[]')$q$, 'not_a_teacher');
select pg_temp.back();

-- ===================================================================== create on picked dates

select pg_temp.put('b1', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.eq('create: three picked dates (one twice), the no-school day kept and named',
  $q$select (public.create_on_dates({b1}, 'Afterschool Help', array['2027-01-21', '2027-01-19', '2027-03-07', '2027-01-21']::date[],
     'Library', '[{"role_name":"Tutor","quantity":2,"start":"15:00","end":"16:30"}]', 'fixed', ' Tutoring ') -> 'no_school_dates')::text$q$,
  '["2027-01-19"]');
select pg_temp.eq('create: the same batch again returns the same event and makes nothing new',
  $q$select (public.create_on_dates({b1}, 'Afterschool Help', array['2027-01-21']::date[], 'Library',
     '[{"role_name":"Tutor","quantity":2,"start":"15:00","end":"16:30"}]') ->> 'event_id') = (select event_id::text from public.shifts where school_id = {T} limit 1)
     and (select count(*) from public.shifts where school_id = {T}) = 3$q$, 'true');
select pg_temp.errs('create: no dates is refused',
  $q$select public.create_on_dates(gen_random_uuid(), 'X', '{}'::date[], '', '[{"start":"15:00","end":"16:00"}]')$q$, 'no_dates');
select pg_temp.errs('create: an end before the start is refused',
  $q$select public.create_on_dates(gen_random_uuid(), 'X', array['2027-02-01']::date[], '', '[{"start":"15:00","end":"14:00"}]')$q$, 'bad_times');
select pg_temp.as_('t2');
select pg_temp.errs('create: staff without a plan grant is refused',
  $q$select public.create_on_dates(gen_random_uuid(), 'X', array['2027-02-01']::date[], '', '[{"start":"15:00","end":"16:00"}]')$q$, 'not_allowed');
select pg_temp.back();

select pg_temp.put('A', (select id from public.shifts where school_id = pg_temp.f('T') and (starts_at at time zone 'America/Los_Angeles')::date = '2027-01-21'));
select pg_temp.put('D', (select id from public.shifts where school_id = pg_temp.f('T') and (starts_at at time zone 'America/Los_Angeles')::date = '2027-01-19'));
select pg_temp.put('M', (select id from public.shifts where school_id = pg_temp.f('T') and (starts_at at time zone 'America/Los_Angeles')::date = '2027-03-07'));
select pg_temp.eq('create: one series across the dates, same local time each day',
  $q$select count(distinct series_id)::text || '/' || count(series_id) || '/' || string_agg(distinct to_char(starts_at at time zone 'America/Los_Angeles', 'HH24:MI'), ',')
     from public.shifts where school_id = {T}$q$, '1/3/15:00');
select pg_temp.eq('create: the tag is trimmed and lowercased, the place is on the event',
  $q$select tag || '/' || location || '/' || coalesce((select max(location) from public.shifts where school_id = {T}), 'none') from public.events where school_id = {T}$q$,
  'tutoring/Library/none');

-- people on A (texts on) and M (checked in, no phone)
do $$
declare v_g uuid;
begin
  insert into public.signups (shift_id, person_id, slot) values (pg_temp.f('A'), pg_temp.f('s1'), 'confirmed');
  insert into public.signups (shift_id, person_id, slot) values (pg_temp.f('A'), pg_temp.f('s2'), 'confirmed');
  insert into public.signups (shift_id, person_id, slot) values (pg_temp.f('M'), pg_temp.f('s3'), 'confirmed') returning id into v_g;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method)
  values (v_g, pg_temp.f('M'), pg_temp.f('s3'), now(), 'teacher');
end $$;

-- ===================================================================== copy to dates

select pg_temp.put('b2', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.eq('copy: two dates make two shifts',
  $q$select jsonb_array_length(public.copy_shifts_to_dates({b2}, array[{A}], array['2027-04-01', '2027-04-02']::date[]) -> 'shift_ids')::text$q$, '2');
select pg_temp.back();
select pg_temp.eq('copy: same event, same series, same local times, nobody signed up',
  $q$select count(*)::text || '/' || bool_and(s.event_id = a.event_id and s.series_id = a.series_id)
          || '/' || string_agg(distinct to_char(s.starts_at at time zone 'America/Los_Angeles', 'HH24:MI'), ',')
          || '/' || sum(s.confirmed_count) || '/' || (select count(*) from public.signups g join public.shifts x on x.id = g.shift_id
                                                     where x.school_id = {T} and (x.starts_at at time zone 'America/Los_Angeles')::date >= '2027-04-01')
     from public.shifts s, public.shifts a
    where a.id = {A} and s.school_id = {T} and (s.starts_at at time zone 'America/Los_Angeles')::date in ('2027-04-01', '2027-04-02')$q$,
  '2/true/15:00/0/0');
select pg_temp.as_('t1');
select pg_temp.eq('copy: undo removes both copies',
  $q$select (public.undo_schedule_batch({b2}) ->> 'reverted')$q$, '2');
select pg_temp.back();
select pg_temp.eq('copy: back to the three originals', $q$select count(*)::text from public.shifts where school_id = {T}$q$, '3');

-- ===================================================================== edit: tokens, refusals, settled texts

select pg_temp.tk('a0', 'A');
select pg_temp.put('e1', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.eq('edit: a move with the current token applies',
  $q$select public.edit_shifts({e1}, jsonb_build_array(pg_temp.item('A', 'a0', '{"delta_minutes":30}'))) ->> 'applied'$q$, '1');
select pg_temp.back();
select pg_temp.eq('edit: the shift moved 30 minutes', $q$select pg_temp.local('A')$q$, '2027-01-21 15:30-17:00');
select pg_temp.eq('text: one queued change text per person, held at least 2 minutes',
  $q$select count(*)::text || '/' || bool_and(send_after >= now() + interval '115 seconds') from public.outbound_messages
     where shift_id = {A} and kind = 'shift_changed' and status = 'queued'$q$, '2/true');

select pg_temp.as_('t1');
select pg_temp.eq('edit: the old token is refused as stale',
  $q$select (public.edit_shifts(gen_random_uuid(), jsonb_build_array(pg_temp.item('A', 'a0', '{"delta_minutes":30}'))) -> 'skipped' -> 0 ->> 'reason')$q$, 'stale');
select pg_temp.back();
select pg_temp.eq('edit: a stale item changed nothing', $q$select pg_temp.local('A')$q$, '2027-01-21 15:30-17:00');

select pg_temp.tk('a1', 'A');
select pg_temp.put('e3', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.eq('edit: a second move inside the window applies',
  $q$select public.edit_shifts({e3}, jsonb_build_array(pg_temp.item('A', 'a1', '{"delta_minutes":30}'))) ->> 'texting'$q$, '2');
select pg_temp.back();
select pg_temp.eq('text: two moves inside 2 minutes leave one text per person, with the final time',
  $q$select count(*)::text || '/' || count(*) filter (where status = 'queued') || '/' || bool_and(body like '%4:00%')
     from public.outbound_messages where shift_id = {A} and kind = 'shift_changed'$q$, '2/2/true');

select pg_temp.as_('t1');
select pg_temp.eq('edit: capacity below the confirmed count is refused',
  $q$select (public.edit_shifts(gen_random_uuid(), jsonb_build_array(pg_temp.item('A', null, '{"capacity":1}'))) -> 'skipped' -> 0 ->> 'reason')$q$, 'below_confirmed');
select pg_temp.eq('edit: an end before the start is refused',
  $q$select (public.edit_shifts(gen_random_uuid(), jsonb_build_array(pg_temp.item('A', null, '{"end":"2027-01-21T10:00:00-08:00"}'))) -> 'skipped' -> 0 ->> 'reason')$q$, 'bad_times');
select pg_temp.eq('edit: a start change after a check-in is refused',
  $q$select (public.edit_shifts(gen_random_uuid(), jsonb_build_array(pg_temp.item('M', null, '{"delta_minutes":15}'))) -> 'skipped' -> 0 ->> 'reason')$q$, 'started');
select pg_temp.eq('edit: one bad item does not stop the rest',
  $q$select public.edit_shifts(gen_random_uuid(), jsonb_build_array(pg_temp.item('A', 'a0', '{"delta_minutes":5}'), pg_temp.item('M', null, '{"capacity":4}'))) ->> 'applied'$q$, '1');
select pg_temp.errs('edit: a create batch id cannot be reused for an edit',
  $q$select public.edit_shifts({b1}, '[]')$q$, 'batch_id_in_use');
select pg_temp.as_('t2');
select pg_temp.eq('edit: staff without a plan grant is refused per item',
  $q$select (public.edit_shifts(gen_random_uuid(), jsonb_build_array(pg_temp.item('A', null, '{"delta_minutes":5}'))) -> 'skipped' -> 0 ->> 'reason')$q$, 'not_allowed');
select pg_temp.back();

-- "Don't text"
select pg_temp.as_('t1');
select pg_temp.eq('dont text: pulls back both queued texts', $q$select public.schedule_dont_text({e3})::text$q$, '2');
select pg_temp.back();
select pg_temp.eq('dont text: nothing left queued', $q$select pg_temp.queued('A')$q$, '0');

select pg_temp.put('e7', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.eq('dont text: a quiet edit applies',
  $q$select public.edit_shifts({e7}, jsonb_build_array(pg_temp.item('A', null, '{"delta_minutes":30}')), true) ->> 'applied'$q$, '1');
select pg_temp.back();
select pg_temp.eq('dont text: a quiet edit queues nothing', $q$select pg_temp.queued('A')$q$, '0');
select pg_temp.as_('t1');
select pg_temp.eq('undo: the quiet edit reverts', $q$select public.undo_schedule_batch({e7}) ->> 'reverted'$q$, '1');
select pg_temp.back();
select pg_temp.eq('undo: quiet edit undone quietly', $q$select pg_temp.local('A') || '/' || pg_temp.queued('A')$q$, '2027-01-21 16:00-17:30/0');

-- undo inside the settle window pulls the text back
select pg_temp.put('e8', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.val($q$select public.edit_shifts({e8}, jsonb_build_array(pg_temp.item('A', null, '{"move_days":1}')))::text$q$);
select pg_temp.back();
select pg_temp.eq('undo: the move queued texts', $q$select pg_temp.local('A') || '/' || pg_temp.queued('A')$q$, '2027-01-22 16:00-17:30/2');
select pg_temp.as_('t1');
select pg_temp.val($q$select public.undo_schedule_batch({e8})::text$q$);
select pg_temp.back();
select pg_temp.eq('undo: inside the window restores the time and cancels the texts', $q$select pg_temp.local('A') || '/' || pg_temp.queued('A')$q$, '2027-01-21 16:00-17:30/0');

-- a location on the shift itself texts like a move, and wins over the event's place
select pg_temp.put('e9', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.val($q$select public.edit_shifts({e9}, jsonb_build_array(pg_temp.item('A', null, '{"location":"Room 5"}')))::text$q$);
select pg_temp.back();
select pg_temp.eq('location: a shift location change queues a text with the new place',
  $q$select count(*)::text || '/' || bool_and(body like '%Room 5%') from public.outbound_messages where shift_id = {A} and kind = 'shift_changed' and status = 'queued'$q$, '2/true');
select pg_temp.as_('t1');
select pg_temp.val($q$select public.schedule_dont_text({e9})::text$q$);
select pg_temp.back();
update public.events set location = 'Annex' where id = (select event_id from public.shifts where id = pg_temp.f('A'));
select pg_temp.eq('location: moving the event does not text a shift with its own place', $q$select pg_temp.queued('A')$q$, '0');

-- ===================================================================== stacked undo restores exact rows

insert into snap select 'D', jsonb_build_object('starts_at', starts_at, 'ends_at', ends_at, 'capacity', capacity, 'location', location)
  from public.shifts where id = pg_temp.f('D');
select pg_temp.put('f1', gen_random_uuid());
select pg_temp.put('f2', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.val($q$select public.edit_shifts({f1}, jsonb_build_array(pg_temp.item('D', null, '{"move_days":1,"location":"Room 9"}')))::text$q$);
select pg_temp.val($q$select public.edit_shifts({f2}, jsonb_build_array(pg_temp.item('D', null, '{"delta_minutes":60,"capacity":3}')))::text$q$);
select pg_temp.eq('stacked: undoing the older move first is held back',
  $q$select (r ->> 'reverted') || '/' || (r -> 'skipped' -> 0 ->> 'reason') from (select public.undo_schedule_batch({f1}) r) x$q$, '0/changed_since');
select pg_temp.eq('stacked: the later move undoes', $q$select public.undo_schedule_batch({f2}) ->> 'reverted'$q$, '1');
select pg_temp.eq('stacked: then the older one undoes', $q$select public.undo_schedule_batch({f1}) ->> 'reverted'$q$, '1');
select pg_temp.errs('stacked: a finished undo cannot run twice', $q$select public.undo_schedule_batch({f1})$q$, 'batch_already_undone');
select pg_temp.back();
select pg_temp.eq('stacked: the shift is exactly as before both moves',
  $q$select (jsonb_build_object('starts_at', starts_at, 'ends_at', ends_at, 'capacity', capacity, 'location', location) = (select v from snap where k = 'D'))::text
     from public.shifts where id = {D}$q$, 'true');
select pg_temp.eq('stacked: both batches are marked undone',
  $q$select count(*)::text from public.schedule_batches where id in ({f1}, {f2}) and undone_at is not null$q$, '2');

-- ===================================================================== delete empty only, undo puts the same row back

update public.shifts set account_code = 'ACCT-77' where id = pg_temp.f('D');
insert into snap select 'Drow', to_jsonb(s) from public.shifts s where s.id = pg_temp.f('D');
select pg_temp.put('g1', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.eq('delete: the empty shift goes, the one with people is refused',
  $q$select (r ->> 'applied') || '/' || (r -> 'skipped' -> 0 ->> 'reason') from (select public.delete_empty_shifts({g1}, array[{A}, {D}]) r) x$q$, '1/has_signups');
select pg_temp.back();
select pg_temp.eq('delete: D is gone, A stays', $q$select count(*)::text from public.shifts where id in ({A}, {D})$q$, '1');
select pg_temp.as_('t1');
select pg_temp.eq('delete: undo reverts it', $q$select public.undo_schedule_batch({g1}) ->> 'reverted'$q$, '1');
select pg_temp.back();
select pg_temp.eq('delete: undo puts back the identical row with its secrets',
  $q$select ((select to_jsonb(s) from public.shifts s where s.id = {D}) = (select v from snap where k = 'Drow'))::text
          || '/' || (select count(*) from public.shift_secrets where shift_id = {D})$q$, 'true/1');

select pg_temp.put('b10', gen_random_uuid());
select pg_temp.put('g2', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.put('E', (public.create_on_dates(pg_temp.f('b10'), 'One Off', array['2027-02-11']::date[], 'Gym',
  '[{"start":"12:00","end":"13:00"}]') -> 'shift_ids' ->> 0)::uuid);
select pg_temp.val($q$select public.delete_empty_shifts({g2}, array[{E}])::text$q$);
select pg_temp.back();
select pg_temp.eq('delete: the last shift takes its event with it',
  $q$select count(*)::text from public.events where school_id = {T} and title = 'One Off'$q$, '0');
select pg_temp.as_('t1');
select pg_temp.val($q$select public.undo_schedule_batch({g2})::text$q$);
select pg_temp.back();
select pg_temp.eq('delete: undo brings the event and shift back',
  $q$select count(*)::text from public.shifts s join public.events e on e.id = s.event_id where s.id = {E} and e.title = 'One Off'$q$, '1');

-- ===================================================================== a title renames the event

select pg_temp.put('rn1', gen_random_uuid());
select pg_temp.put('rn2', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.put('RN', (public.create_on_dates(pg_temp.f('rn1'), 'Two Night', array['2027-06-07', '2027-06-08']::date[], 'Gym',
  '[{"start":"12:00","end":"13:00"}]') -> 'shift_ids' ->> 0)::uuid);
select pg_temp.eq('rename: a shift of a two-shift event takes a new title',
  $q$select public.edit_shifts({rn2}, jsonb_build_array(jsonb_build_object('shift_id', {RN}, 'title', ' Renamed Night '))) ->> 'applied'$q$, '1');
select pg_temp.back();
select pg_temp.eq('rename: both shifts of the event carry it',
  $q$select count(*)::text from public.shifts s join public.events e on e.id = s.event_id where e.id = (select event_id from public.shifts where id = {RN}) and e.title = 'Renamed Night'$q$, '2');
select pg_temp.as_('t1');
select pg_temp.eq('rename: a blank title is refused',
  $q$select public.edit_shifts(gen_random_uuid(), jsonb_build_array(jsonb_build_object('shift_id', {RN}, 'title', '  '))) -> 'skipped' -> 0 ->> 'reason'$q$, 'title_required');
select pg_temp.val($q$select public.undo_schedule_batch({rn2})::text$q$);
select pg_temp.back();
select pg_temp.eq('rename: undo puts the old title back',
  $q$select title from public.events where id = (select event_id from public.shifts where id = {RN})$q$, 'Two Night');

-- ===================================================================== shifts_between

select pg_temp.as_('t1');
select pg_temp.eq('between: rows in range with effective place, override flag and series size',
  $q$select string_agg(to_char(starts_at at time zone 'America/Los_Angeles', 'MM-DD') || ' ' || location || ' ' || own_location || ' ' || series_size, ',' order by starts_at)
     from public.shifts_between('2027-01-01', '2027-03-31')$q$,
  '01-19 Annex false 3,01-21 Room 5 true 3,02-11 Gym false 1,03-07 Annex false 3');
select pg_temp.back();
update public.events set archived_at = now() where id = (select event_id from public.shifts where id = pg_temp.f('E'));
select pg_temp.as_('t1');
select pg_temp.eq('between: an archived event drops out',
  $q$select count(*)::text from public.shifts_between('2027-01-01', '2027-03-31')$q$, '3');
select pg_temp.errs('between: a backwards range is refused', $q$select count(*) from public.shifts_between('2027-03-01', '2027-01-01')$q$, 'bad_range');
select pg_temp.as_('s1');
select pg_temp.errs('between: a student cannot read the calendar', $q$select count(*) from public.shifts_between('2027-01-01', '2027-03-31')$q$, 'not_console');
select pg_temp.back();

-- ===================================================================== review fixes (PR #40)

-- t2 becomes a console user with door rights only: reads the console, plans nothing.
insert into public.access_grants (school_id, person_id, capability, scope_kind, granted_by)
values (pg_temp.f('T'), pg_temp.f('t2'), 'door', 'all', pg_temp.f('t1'));

-- 1. undoing a creation: someone who cannot plan it changes nothing; a refused item keeps the batch open
select pg_temp.put('c1', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.val($q$select public.create_on_dates({c1}, 'Undo Owner', array['2027-05-10', '2027-05-11']::date[], 'Gym',
  '[{"start":"12:00","end":"13:00"}]')::text$q$);
select pg_temp.back();
select pg_temp.put('X1', (select id from public.shifts where school_id = pg_temp.f('T') and (starts_at at time zone 'America/Los_Angeles')::date = '2027-05-10'));
insert into public.signups (shift_id, person_id, slot) values (pg_temp.f('X1'), pg_temp.f('s3'), 'confirmed');
select pg_temp.as_('t2');
select pg_temp.errs('create undo: someone who cannot plan it is refused up front', $q$select public.undo_schedule_batch({c1})$q$, 'not_allowed');
select pg_temp.back();
select pg_temp.eq('create undo: the refused attempt left both shifts and the batch open',
  $q$select (select count(*) from public.shifts s join public.events e on e.id = s.event_id where e.title = 'Undo Owner' and e.school_id = {T})::text
          || '/' || (select voided_at is null from public.batches where id = {c1})$q$, '2/true');
select pg_temp.as_('t1');
select pg_temp.eq('create undo: a shift with a signup is skipped, the empty one goes',
  $q$select (r ->> 'reverted') || '/' || (r -> 'skipped' -> 0 ->> 'reason') from (select public.undo_schedule_batch({c1}) r) x$q$, '1/signed_up_since');
select pg_temp.back();
select pg_temp.eq('create undo: a skipped item keeps the batch open', $q$select (voided_at is null)::text from public.batches where id = {c1}$q$, 'true');
delete from public.signups where shift_id = pg_temp.f('X1');
select pg_temp.as_('t1');
select pg_temp.eq('create undo: the retry finishes the rest', $q$select public.undo_schedule_batch({c1}) ->> 'reverted'$q$, '1');
select pg_temp.errs('create undo: then it is done', $q$select public.undo_schedule_batch({c1})$q$, 'batch_already_undone');
select pg_temp.back();

-- 2. the delete log hides account_code from console readers, and undo still restores it (checked above)
select pg_temp.as_('t2');
select pg_temp.eq('delete log: a console reader sees the snapshot without account_code',
  $q$select count(*)::text || '/' || bool_or(before -> 'shift' ? 'account_code') from public.schedule_edits where batch_id = {g1}$q$, '1/false');
select pg_temp.errs('delete log: the kept account_code cannot be selected',
  $q$select account_code from public.schedule_edits where batch_id = {g1}$q$, 'permission denied for table schedule_edits');
select pg_temp.back();
select pg_temp.eq('delete log: the definer-only column holds it', $q$select account_code from public.schedule_edits where batch_id = {g1}$q$, 'ACCT-77');

-- 3. undo will not move the start of a shift someone has checked in to
select pg_temp.put('c3', gen_random_uuid());
select pg_temp.put('h1', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.put('U', (public.create_on_dates(pg_temp.f('c3'), 'Undo Started', array['2027-05-12']::date[], 'Gym',
  '[{"start":"12:00","end":"13:00"}]') -> 'shift_ids' ->> 0)::uuid);
select pg_temp.val($q$select public.edit_shifts({h1}, jsonb_build_array(pg_temp.item('U', null, '{"delta_minutes":30}')))::text$q$);
select pg_temp.back();
do $$
declare v_g uuid;
begin
  insert into public.signups (shift_id, person_id, slot) values (pg_temp.f('U'), pg_temp.f('s3'), 'confirmed') returning id into v_g;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method) values (v_g, pg_temp.f('U'), pg_temp.f('s3'), now(), 'teacher');
end $$;
select pg_temp.as_('t1');
select pg_temp.eq('undo started: a start change after a check-in is refused',
  $q$select (r ->> 'reverted') || '/' || (r -> 'skipped' -> 0 ->> 'reason') from (select public.undo_schedule_batch({h1}) r) x$q$, '0/started');
select pg_temp.back();
select pg_temp.eq('undo started: the shift keeps its moved time', $q$select pg_temp.local('U')$q$, '2027-05-12 12:30-13:30');

-- 4. a capacity raise that promotes: "Don't text" covers the promotion, and the batch offers no undo
select pg_temp.put('c4', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.val($q$select public.create_on_dates({c4}, 'Promote Test', array['2027-05-13', '2027-05-14']::date[], 'Gym',
  '[{"start":"12:00","end":"13:00","quantity":1}]')::text$q$);
select pg_temp.back();
select pg_temp.put('P1', (select id from public.shifts where school_id = pg_temp.f('T') and (starts_at at time zone 'America/Los_Angeles')::date = '2027-05-13'));
select pg_temp.put('P2', (select id from public.shifts where school_id = pg_temp.f('T') and (starts_at at time zone 'America/Los_Angeles')::date = '2027-05-14'));
insert into public.signups (shift_id, person_id, slot) values
  (pg_temp.f('P1'), pg_temp.f('s1'), 'confirmed'), (pg_temp.f('P1'), pg_temp.f('s2'), 'waitlist'),
  (pg_temp.f('P2'), pg_temp.f('s1'), 'confirmed'), (pg_temp.f('P2'), pg_temp.f('s2'), 'waitlist');

select pg_temp.put('k1', gen_random_uuid());
select pg_temp.as_('t1');
select pg_temp.eq('promote: a quiet capacity raise reports one promoted',
  $q$select public.edit_shifts({k1}, jsonb_build_array(pg_temp.item('P1', null, '{"capacity":2}')), true) ->> 'promoted'$q$, '1');
select pg_temp.back();
select pg_temp.eq('promote: the student is in, and a quiet edit queues no promotion text',
  $q$select (select slot from public.signups where shift_id = {P1} and person_id = {s2})
          || '/' || (select count(*) from public.outbound_messages where shift_id = {P1} and kind = 'promoted')$q$, 'confirmed/0');
select pg_temp.as_('t1');
select pg_temp.errs('promote: a batch that promoted cannot be undone', $q$select public.undo_schedule_batch({k1})$q$, 'promoted');
-- Inside one transaction every batch shares now(), so the list's tiebreak is the random id: ask for the maximum
-- page so the batch under test is never cut off by the default limit of 20.
select pg_temp.eq('promote: history carries the count so no Undo is offered',
  $q$select promoted::text from public.schedule_history(100) where batch_id = {k1}$q$, '1');

select pg_temp.put('k2', gen_random_uuid());
select pg_temp.val($q$select public.edit_shifts({k2}, jsonb_build_array(pg_temp.item('P2', null, '{"capacity":2}')))::text$q$);
select pg_temp.back();
select pg_temp.eq('promote: a texting edit holds the promotion text 2 minutes',
  $q$select count(*)::text || '/' || bool_and(send_after >= now() + interval '115 seconds') from public.outbound_messages
     where shift_id = {P2} and kind = 'promoted' and status = 'queued'$q$, '1/true');
select pg_temp.as_('t1');
select pg_temp.eq('promote: dont text pulls the promotion text back', $q$select public.schedule_dont_text({k2})::text$q$, '1');
select pg_temp.back();
select pg_temp.eq('promote: nothing left queued',
  $q$select count(*)::text from public.outbound_messages where shift_id = {P2} and status = 'queued'$q$, '0');

-- ===================================================================== a second apply changes nothing

\i supabase/migrations/20261230140000_schedule.sql
select pg_temp.eq('rerun: a school that saved its own list keeps it',
  $q$select count(*)::text from public.location_presets where school_id = {T}$q$, '2');
select pg_temp.eq('rerun: still one touch trigger',
  $q$select count(*)::text from pg_trigger where tgrelid = 'public.shifts'::regclass and tgname = 'shifts_touch'$q$, '1');

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'schedule: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
