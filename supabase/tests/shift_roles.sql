-- Shift roles backend test (migration 20261226100000). Self-asserting, builds its own school, always rolls back:
--   psql "$DB_URL" -f supabase/tests/shift_roles.sql
-- Addresses end in @pilot-test.invalid. Any failed assertion makes the script end with an error after the summary.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
grant all on res, fx to public;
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

create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_grade integer default 10) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@pilot-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@pilot-test.invalid', 'Roles ' || upper(p_key), p_role, 'active',
          case when p_role = 'student' then p_grade end)
  returning id into v_id;
  perform pg_temp.put(p_key, v_id);
  perform pg_temp.put('a_' || p_key, v_auth);
end $$;

-- ===================================================================== fixtures

do $$
declare v_t uuid; v_id uuid;
begin
  insert into public.schools (slug, name, timezone, no_school_dates, minimum_days)
  values ('roles-' || substr(md5(random()::text), 1, 10), 'Roles Test School', 'America/Los_Angeles',
          array['2027-01-19', '2027-02-16', '2027-02-17', '2027-02-18']::date[], array['2027-01-27']::date[])
  returning id into v_t;
  perform pg_temp.put('T', v_t);
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_t, 'Spring', '2027-01-05', '2027-06-04');
  perform pg_temp.mkp('t1', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('t1');
  perform pg_temp.mkp('s1', v_t, 'student');
  perform pg_temp.mkp('s2', v_t, 'student');
  perform pg_temp.mkp('s3', v_t, 'student');
end $$;

-- ===================================================================== templates

select pg_temp.eq('seed: new school gets the 8 templates', $q$select count(*)::text from public.shift_templates where school_id = {T}$q$, '8');

-- ===================================================================== series

select pg_temp.as_('t1');
select pg_temp.eq('series: Tue/Wed/Thu Jan 5 to term end skips every no-school date',
  $q$select count(*) filter (where status = 'skipped')::text from public.series_preview(array[2,3,4]::smallint[], '2027-01-05')$q$, '4');
select pg_temp.eq('series: a no-school date is never listed ok',
  $q$select count(*)::text from public.series_preview(array[2,3,4]::smallint[], '2027-01-05') where status = 'ok' and on_date in ('2027-01-19', '2027-02-16', '2027-02-17', '2027-02-18')$q$, '0');
select pg_temp.eq('series: the minimum day is marked',
  $q$select count(*)::text from public.series_preview(array[2,3,4]::smallint[], '2027-01-05') where status = 'minimum_day' and on_date = '2027-01-27'$q$, '1');
select pg_temp.eq('series: ends on the term end date',
  $q$select max(on_date)::text from public.series_preview(array[2,3,4]::smallint[], '2027-01-05')$q$, '2027-06-03');

select pg_temp.put('b1', gen_random_uuid());
select pg_temp.val($q$select public.create_night({b1}, 'Game Night', '2027-01-05', 'Gym',
  '[{"role_name":"Scorekeeper","quantity":2,"start":"18:00","end":"20:00","audience":"students","pay":"unpaid"},
    {"role_name":"Security","quantity":1,"start":"17:30","end":"21:00","audience":"staff","pay":"paid","account_code":"4421"}]'::jsonb,
  array[2,3,4]::smallint[])::text$q$);
select pg_temp.back();
select pg_temp.eq('series: shifts = dates x roles',
  $q$select (count(*) = 2 * (select count(*) from public.series_preview(array[2,3,4]::smallint[], '2027-01-05') where status <> 'skipped') )::text from public.shifts where school_id = {T}$q$ , 'true');
select pg_temp.eq('series: no shift on a skipped date',
  $q$select count(*)::text from public.shifts where school_id = {T} and (starts_at at time zone 'America/Los_Angeles')::date in ('2027-01-19', '2027-02-16', '2027-02-17', '2027-02-18')$q$, '0');
select pg_temp.eq('series: the paid staff role keeps pay and account code',
  $q$select count(distinct account_code)::text || '/' || min(pay) || '/' || min(audience) from public.shifts where school_id = {T} and role_name = 'Security'$q$, '1/paid/staff');

-- undo of a whole series removes it
select pg_temp.as_('t1');
select pg_temp.val($q$select public.undo_batch({b1}, 'test')::text$q$);
select pg_temp.back();
select pg_temp.eq('series: undo removes every shift and the event', $q$select (select count(*) from public.shifts where school_id = {T})::text || '/' || (select count(*) from public.events where school_id = {T})$q$, '0/0');

-- ===================================================================== single night, duplicate, audience

select pg_temp.as_('t1');
select pg_temp.put('b2', gen_random_uuid());
select pg_temp.val($q$select public.create_night({b2}, 'Open House', (current_date + 14), 'Library',
  '[{"role_name":"Greeter","quantity":3,"start":"17:00","end":"19:00","audience":"students"},
    {"role_name":"Tech","quantity":1,"start":"16:30","end":"19:30","audience":"staff","pay":"paid"},
    {"role_name":"Helper","quantity":2,"start":"17:00","end":"19:00","audience":"both"}]'::jsonb)::text$q$);
select pg_temp.back();
select pg_temp.put('ev1', (select id from public.events where school_id = pg_temp.f('T') and title = 'Open House'));
select pg_temp.put('shG', (select id from public.shifts where school_id = pg_temp.f('T') and role_name = 'Greeter'));
select pg_temp.put('shT', (select id from public.shifts where school_id = pg_temp.f('T') and role_name = 'Tech'));
select pg_temp.put('shH', (select id from public.shifts where school_id = pg_temp.f('T') and role_name = 'Helper'));

select pg_temp.as_('s1');
select pg_temp.errs('audience: a student cannot take a staff shift', $q$select public.sign_up({shT})$q$, 'wrong_audience');
select pg_temp.errs('audience: a student can take a students shift', $q$select public.sign_up({shG})$q$, null);
select pg_temp.as_('s3');
select pg_temp.errs('audience: a student can take a both shift', $q$select public.sign_up({shH})$q$, null);
select pg_temp.as_('t1');
select pg_temp.put('b0', gen_random_uuid());
select pg_temp.eq('audience: even a teacher cannot place a student on a staff shift',
  $q$select (public.bulk_add_to_shift({b0}, {shT}, array[{s2}], false, null) -> 'skipped' -> 0 ->> 'reason')$q$, 'wrong_audience');
select pg_temp.back();

select pg_temp.as_('t1');
select pg_temp.put('b3', gen_random_uuid());
select pg_temp.val($q$select public.duplicate_event({b3}, {ev1}, (current_date + 21))::text$q$);
select pg_temp.back();
select pg_temp.eq('duplicate: all roles come along',
  $q$select count(*)::text from public.shifts s join public.events e on e.id = s.event_id where e.school_id = {T} and e.title = 'Open House' and (s.starts_at at time zone 'America/Los_Angeles')::date = current_date + 21$q$, '3');
select pg_temp.eq('duplicate: zero signups',
  $q$select count(*)::text from public.signups g join public.shifts s on s.id = g.shift_id where s.id <> {shG} and s.id <> {shH} and s.id <> {shT} and s.school_id = {T}$q$, '0');
select pg_temp.eq('duplicate: roles keep audience and pay',
  $q$select string_agg(role_name || ':' || audience || ':' || pay, ',' order by position) from public.shifts s where (s.starts_at at time zone 'America/Los_Angeles')::date = current_date + 21 and s.school_id = {T}$q$,
  'Greeter:students:unpaid,Tech:staff:paid,Helper:both:unpaid');

select pg_temp.as_('t1');
select pg_temp.put('tpl', public.save_template(pg_temp.f('ev1'), 'Open House test'));
select pg_temp.back();
select pg_temp.eq('template: saved with minute offsets from the earliest start',
  $q$select (roles -> 1 ->> 'start') || '/' || (roles -> 1 ->> 'end') from public.shift_templates where id = {tpl}$q$, '0/180');
select pg_temp.as_('s1');
select pg_temp.eq('template: students read none', $q$select count(*)::text from public.shift_templates$q$, '0');
select pg_temp.back();

-- ===================================================================== stipend grants

select pg_temp.as_('t1');
select pg_temp.put('b4', gen_random_uuid());
select pg_temp.val($q$select public.bulk_add_hours({b4}, array[{s2}, {s3}], 5, 'Winter stipend', 'stipend', 'paid', '4421', current_date - 3)::text$q$);
select pg_temp.back();
select pg_temp.eq('stipend: two paid stipend entries with the code',
  $q$select count(*)::text from public.hours_entries where person_id in ({s2}, {s3}) and kind = 'stipend' and pay = 'paid' and account_code = '4421' and voided_at is null$q$, '2');
select pg_temp.as_('t1');
select pg_temp.val($q$select public.undo_batch({b4}, 'test')::text$q$);
select pg_temp.back();
select pg_temp.eq('stipend: undo voids both',
  $q$select count(*)::text from public.hours_entries where person_id in ({s2}, {s3}) and kind = 'stipend' and voided_at is null$q$, '0');

-- ===================================================================== cancel with credit for the present

do $$
declare v_ev uuid; v_sh uuid; v_a uuid; v_b uuid; v_se uuid;
begin
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by)
  values (pg_temp.f('T'), 'Cancel Night', 'Gym', 'fixed', 2, pg_temp.f('t1')) returning id into v_ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, role_name)
  values (v_ev, pg_temp.f('T'), now() - interval '1 hour', now() + interval '1 hour', 5, 'Usher') returning id into v_sh;
  perform pg_temp.put('shC', v_sh);
  insert into public.signups (shift_id, person_id, slot) values (v_sh, pg_temp.f('s1'), 'confirmed') returning id into v_a;
  insert into public.signups (shift_id, person_id, slot) values (v_sh, pg_temp.f('s2'), 'confirmed') returning id into v_b;
  perform pg_temp.put('gA', v_a);
  perform pg_temp.put('gB', v_b);
  insert into public.person_sms (person_id, phone, sms_opt_in_at, phone_confirmed_at)
  values (pg_temp.f('s2'), '+14085550192', now(), now())
  on conflict (person_id) do update set sms_opt_in_at = now(), sms_opt_out_at = null;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method)
  values (v_a, v_sh, pg_temp.f('s1'), now() - interval '50 minutes', 'kiosk');
end $$;

select pg_temp.as_('t1');
select pg_temp.put('b5', gen_random_uuid());
select pg_temp.val($q$select public.cancel_shift({b5}, {shC}, 'Rain', true)::text$q$);
select pg_temp.back();
select pg_temp.eq('cancel: shift is cancelled with its reason', $q$select cancel_reason from public.shifts where id = {shC}$q$, 'Rain');
select pg_temp.eq('cancel: only the checked-in person is credited',
  $q$select (select count(*) from public.hours_entries where person_id = {s1} and kind = 'shift' and voided_at is null)::text || '/' || (select count(*) from public.hours_entries where person_id = {s2} and kind = 'shift' and voided_at is null)::text$q$, '1/0');
select pg_temp.eq('cancel: the absent signup is removed', $q$select state from public.signups where id = {gB}$q$, 'removed');
select pg_temp.eq('cancel: the credited signup stays active', $q$select state from public.signups where id = {gA}$q$, 'active');
select pg_temp.eq('cancel: the removed student with a phone gets one queued text',
  $q$select count(*)::text || ' ' || min(status) || ' ' || (min(body) like 'Gatsby: Usher Cancel Night % is cancelled.')::text from public.outbound_messages where signup_id = {gB} and kind = 'shift_cancelled'$q$, '1 queued true');
select pg_temp.eq('cancel: the cancel text waits about 2 minutes so Undo can pull it back',
  $q$select (min(send_after) > now() + interval '100 seconds')::text from public.outbound_messages where signup_id = {gB} and kind = 'shift_cancelled'$q$, 'true');
select pg_temp.eq('cancel: the credited student gets no cancel text',
  $q$select count(*)::text from public.outbound_messages where signup_id = {gA} and kind = 'shift_cancelled'$q$, '0');
select pg_temp.as_('s3');
select pg_temp.errs('cancel: sign-up refuses a cancelled shift', $q$select public.sign_up({shC})$q$, 'shift_cancelled');
select pg_temp.as_('t1');
select pg_temp.val($q$select public.undo_batch({b5}, 'test')::text$q$);
select pg_temp.back();
select pg_temp.eq('undo cancel: shift is live again', $q$select (cancelled_at is null)::text from public.shifts where id = {shC}$q$, 'true');
select pg_temp.eq('undo cancel: the removed signup is restored', $q$select state from public.signups where id = {gB}$q$, 'active');
select pg_temp.eq('undo cancel: the credit is voided',
  $q$select count(*)::text from public.hours_entries where person_id = {s1} and kind = 'shift' and voided_at is null$q$, '0');
select pg_temp.eq('undo cancel: the queued cancel text is voided, not sent',
  $q$select string_agg(status || ' ' || coalesce(error, '-'), ',') from public.outbound_messages where signup_id = {gB} and kind = 'shift_cancelled'$q$, 'canceled undone');
select pg_temp.eq('undo cancel: nothing is left queued for the shift',
  $q$select count(*)::text from public.outbound_messages where shift_id = {shC} and status = 'queued'$q$, '0');

-- ===================================================================== undo after the cancel text went out

do $$
declare v_ev uuid; v_sh uuid; v_g uuid;
begin
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by)
  values (pg_temp.f('T'), 'Late Undo Night', 'Gym', 'fixed', 2, pg_temp.f('t1')) returning id into v_ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (v_ev, pg_temp.f('T'), now() + interval '3 days', now() + interval '3 days 2 hours', 5) returning id into v_sh;
  perform pg_temp.put('shL', v_sh);
  insert into public.signups (shift_id, person_id, slot) values (v_sh, pg_temp.f('s2'), 'confirmed') returning id into v_g;
  perform pg_temp.put('gL', v_g);
end $$;
select pg_temp.as_('t1');
select pg_temp.put('bL', gen_random_uuid());
select pg_temp.val($q$select public.cancel_shift({bL}, {shL}, 'Storm', false)::text$q$);
select pg_temp.back();
select pg_temp.eq('late undo: the cancel queued one text', $q$select count(*)::text from public.outbound_messages where signup_id = {gL} and kind = 'shift_cancelled' and status = 'queued'$q$, '1');
update public.outbound_messages set status = 'sent', sent_at = now() where signup_id = pg_temp.f('gL') and kind = 'shift_cancelled';
select pg_temp.as_('t1');
select pg_temp.eq('late undo: it reverts the shift and the signup', $q$select public.undo_batch({bL}, 'oops') ->> 'reverted'$q$, '2');
select pg_temp.back();
select pg_temp.eq('late undo: the shift is live and the student is back',
  $q$select (s.cancelled_at is null)::text || ' ' || g.state || ' ' || g.slot from public.shifts s join public.signups g on g.shift_id = s.id where g.id = {gL}$q$, 'true active confirmed');
select pg_temp.eq('late undo: the sent text stays sent', $q$select status from public.outbound_messages where signup_id = {gL} and kind = 'shift_cancelled'$q$, 'sent');
select pg_temp.eq('late undo: nothing new is queued',
  $q$select count(*)::text from public.outbound_messages where shift_id = {shL} and status = 'queued'$q$, '0');

-- ===================================================================== staff-only data stays hidden from students

do $$
declare v_ev uuid;
begin
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by)
  values (pg_temp.f('T'), 'Staff Night', 'Gate', 'fixed', 2, pg_temp.f('t1')) returning id into v_ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, role_name, audience, pay, account_code)
  values (v_ev, pg_temp.f('T'), now() + interval '2 days', now() + interval '2 days 2 hours', 2, 'Security', 'staff', 'paid', '4421');
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by, pay, account_code)
  values (pg_temp.f('T'), pg_temp.f('s1'), 'manual', 1, 'Paid gate', pg_temp.f('t1'), 'paid', '7788');
end $$;

select pg_temp.as_('s1');
select pg_temp.eq('privacy: a student sees no staff-audience shift',
  $q$select count(*)::text from public.shifts where audience = 'staff'$q$, '0');
select pg_temp.eq('privacy: a student still sees the students shifts',
  $q$select (count(*) > 0)::text from public.shifts where audience = 'students'$q$, 'true');
select pg_temp.errs('privacy: a student cannot select shifts.account_code',
  $q$select account_code from public.shifts$q$, 'permission denied for table shifts');
select pg_temp.errs('privacy: a student cannot select hours_entries.account_code',
  $q$select account_code from public.hours_entries$q$, 'permission denied for table hours_entries');
select pg_temp.errs('privacy: select * on shifts is refused too', $q$select * from public.shifts$q$, 'permission denied for table shifts');
select pg_temp.eq('privacy: a student still reads own ledger columns',
  $q$select count(*)::text from (select id, person_id, kind, hours, reason, effective_at, void_reason from public.hours_entries) x where person_id = {s1} and reason = 'Paid gate'$q$, '1');
select pg_temp.errs('privacy: a student cannot call shift_account_codes', $q$select * from public.shift_account_codes()$q$, 'not_a_teacher');
select pg_temp.errs('privacy: a student cannot call hours_account_codes', $q$select * from public.hours_account_codes()$q$, 'not_a_teacher');
select pg_temp.as_('t1');
select pg_temp.eq('privacy: a teacher sees the staff shifts', $q$select (count(*) > 0)::text from public.shifts where audience = 'staff'$q$, 'true');
select pg_temp.eq('privacy: a teacher reads shift account codes through the function',
  $q$select bool_or(account_code = '4421')::text from public.shift_account_codes()$q$, 'true');
select pg_temp.eq('privacy: a teacher reads ledger account codes through the function',
  $q$select account_code from public.hours_account_codes({s1})$q$, '7788');
select pg_temp.back();

-- ===================================================================== cancel keeps verified hours; undo restores them

do $$
declare v_ev uuid; v_sh uuid; v_a uuid; v_b uuid;
begin
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by)
  values (pg_temp.f('T'), 'Verified Night', 'Gym', 'fixed', 2, pg_temp.f('t1')) returning id into v_ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, role_name)
  values (v_ev, pg_temp.f('T'), now() - interval '3 hours', now() - interval '1 hour', 5, 'Usher') returning id into v_sh;
  perform pg_temp.put('shD', v_sh);
  insert into public.signups (shift_id, person_id, slot) values (v_sh, pg_temp.f('s1'), 'confirmed') returning id into v_a;
  insert into public.signups (shift_id, person_id, slot) values (v_sh, pg_temp.f('s2'), 'confirmed') returning id into v_b;
  perform pg_temp.put('gD1', v_a);
  perform pg_temp.put('gD2', v_b);
  perform public._credit_signup(v_a, pg_temp.f('t1'));
end $$;

select pg_temp.as_('t1');
select pg_temp.put('b6', gen_random_uuid());
select pg_temp.eq('cancel: a present signup is reported skipped',
  $q$select (public.cancel_shift({b6}, {shD}, 'Power cut', false) -> 'skipped' -> 0 ->> 'reason')$q$, 'already_credited');
select pg_temp.back();
select pg_temp.eq('cancel: the verified hours survive', $q$select count(*)::text from public.hours_entries where signup_id = {gD1} and voided_at is null$q$, '1');
select pg_temp.eq('cancel: the verified signup stays active', $q$select state from public.signups where id = {gD1}$q$, 'active');
select pg_temp.eq('cancel: the unreviewed signup is still removed', $q$select state from public.signups where id = {gD2}$q$, 'removed');

do $$
declare v_ev uuid; v_sh uuid; v_a uuid;
begin
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by)
  values (pg_temp.f('T'), 'Undo Night', 'Gym', 'fixed', 2, pg_temp.f('t1')) returning id into v_ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, role_name)
  values (v_ev, pg_temp.f('T'), now() - interval '1 hour', now() + interval '1 hour', 5, 'Usher') returning id into v_sh;
  perform pg_temp.put('shE', v_sh);
  insert into public.signups (shift_id, person_id, slot) values (v_sh, pg_temp.f('s3'), 'confirmed') returning id into v_a;
  perform pg_temp.put('gE', v_a);
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method)
  values (v_a, v_sh, pg_temp.f('s3'), now() - interval '50 minutes', 'kiosk');
  perform public._credit_signup(v_a, pg_temp.f('t1'));
end $$;

select pg_temp.as_('t1');
select pg_temp.put('b7', gen_random_uuid());
select pg_temp.val($q$select public.cancel_shift({b7}, {shE}, 'Fire drill', true)::text$q$);
select pg_temp.val($q$select public.undo_batch({b7}, 'oops')::text$q$);
select pg_temp.back();
select pg_temp.eq('undo cancel: a signup that was present is re-credited',
  $q$select count(*)::text || '/' || coalesce(max(hours)::text, '-') from public.hours_entries where signup_id = {gE} and kind = 'shift' and voided_at is null$q$, '1/2.00');
select pg_temp.eq('undo cancel: and is present again', $q$select review_status from public.signups where id = {gE}$q$, 'present');

-- ===================================================================== a second apply changes nothing

\i supabase/migrations/20261226100000_shift_roles.sql
select pg_temp.eq('rerun: hours_entries_kind_link keeps its signup_id and request_id checks',
  $q$select (d like '%signup_id%' and d like '%request_id%' and d like '%stipend%' and d like '%retro%')::text from (select pg_get_constraintdef(oid) d from pg_constraint where conrelid = 'public.hours_entries'::regclass and conname = 'hours_entries_kind_link') x$q$, 'true');
select pg_temp.eq('rerun: the kind list check still lists stipend and retro and is a pure list',
  $q$select count(*)::text from pg_constraint where conrelid = 'public.hours_entries'::regclass and pg_get_constraintdef(oid) like '%kind = ANY%' and pg_get_constraintdef(oid) like '%stipend%' and pg_get_constraintdef(oid) not like '%signup_id%'$q$, '1');
select pg_temp.errs('rerun: a shift entry without a signup is still refused',
  $q$insert into public.hours_entries (school_id, person_id, kind, hours, reason) values ({T}, {s1}, 'shift', 1, 'x')$q$,
  'new row for relation "hours_entries" violates check constraint "hours_entries_kind_link"');
select pg_temp.as_('s1');
select pg_temp.eq('rerun: a student still sees no staff shift', $q$select count(*)::text from public.shifts where audience = 'staff'$q$, '0');
select pg_temp.back();

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'shift_roles: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
