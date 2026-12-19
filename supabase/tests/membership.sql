-- Membership, the active school and the domain lock (migration 20270101100000_membership, ADR 0039).
-- Self-asserting, always rolls back. Addresses end in .invalid.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
grant all on res, fx to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

create function pg_temp.f(p_key text) returns uuid language sql stable as $$ select v from fx where k = p_key $$;
create function pg_temp.put(p_key text, p_val uuid) returns void language sql as $$
  insert into fx (k, v) values (p_key, p_val) on conflict (k) do update set v = excluded.v
$$;

create function pg_temp.sub(p_sql text) returns text language plpgsql as $$
declare r record; s text := p_sql;
begin
  for r in select k, v from fx order by length(k) desc loop
    s := replace(s, '{' || r.k || '}', quote_literal(r.v::text) || '::uuid');
  end loop;
  return s;
end $$;

create function pg_temp.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  execute pg_temp.sub(p_sql) into r;
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'null') || ', want ' || coalesce(p_expected, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create function pg_temp.errs(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  begin
    execute pg_temp.sub(p_sql);
  exception when others then r := sqlerrm;
  end;
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'no error') || ', want ' || coalesce(p_expected, 'no error'));
end $$;

-- Signs in as a login with an email, the way the API does.
create function pg_temp.as_(p_key text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_key), 'role', 'authenticated',
    'email', (select email from auth.users where id = pg_temp.f('a_' || p_key)))::text, true);
  set local role authenticated;
end $$;

create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
end $$;

create function pg_temp.back() returns void language plpgsql as $$
begin reset role; perform set_config('request.jwt.claims', '', true); end $$;

create function pg_temp.login(p_key text, p_email text) returns void language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users (id, aud, role, email) values (v, 'authenticated', 'authenticated', p_email);
  perform pg_temp.put('a_' || p_key, v);
end $$;

-- ===================================================================== fixtures

-- Two schools share a district domain; a third has its own. Each has a published shift.
do $$
declare v uuid; e uuid; k text;
begin
  foreach k in array array['A', 'B', 'C'] loop
    insert into public.schools (slug, name, student_domains, staff_domains)
    values ('m-' || lower(k), 'School ' || k,
            case when k = 'C' then array['kids.c-dist.invalid'] else array['kids.ab-dist.invalid'] end,
            case when k = 'C' then array['c-dist.invalid'] else array['ab-dist.invalid'] end)
    returning id into v;
    perform pg_temp.put(k, v);
    insert into public.events (school_id, title, location, credit_rule, fixed_hours, drop_in)
    values (v, 'Event ' || k, 'Gym', 'fixed', 2, false) returning id into e;
    insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
    values (e, v, now() + interval '1 day', now() + interval '1 day 2 hours', 5);
  end loop;
end $$;

-- Rostered in A and B under one email; an admin of A; plain district logins.
insert into public.people (school_id, email, full_name, role, grade)
values (pg_temp.f('A'), 'twin@kids.ab-dist.invalid', 'Twin', 'student', 10),
       (pg_temp.f('B'), 'twin@kids.ab-dist.invalid', 'Twin', 'student', 10),
       (pg_temp.f('A'), 'boss@ab-dist.invalid', 'Boss', 'staff', null);
update public.people set is_admin = true where email = 'boss@ab-dist.invalid';
select pg_temp.login('twin', 'twin@kids.ab-dist.invalid');
select pg_temp.login('boss', 'boss@ab-dist.invalid');
select pg_temp.login('walkin', 'walkin@kids.ab-dist.invalid');
select pg_temp.login('solo', 'solo@kids.c-dist.invalid');
select pg_temp.login('stranger', 'who@elsewhere.invalid');

-- ===================================================================== one school: seamless

select pg_temp.as_('solo');
select pg_temp.eq('M1 a domain with one school joins without a picker', $q$select (select status from public.claim_person())$q$, 'active');
select pg_temp.eq('M2 and that school is active', $q$select public.current_school_id() = {C}$q$, 'true');
select pg_temp.eq('M3 and the choices list holds just it', $q$select string_agg(slug, ',') from public.school_choices()$q$, 'm-c');

select pg_temp.as_('stranger');
select pg_temp.errs('M4 an unknown domain is refused', $q$select public.claim_person()$q$, 'domain_not_allowed');

-- ===================================================================== shared domain: picker

select pg_temp.as_('walkin');
select pg_temp.errs('M5 a domain shared by two schools asks to pick', $q$select public.claim_person()$q$, 'pick_school');
select pg_temp.eq('M6 the picker lists only the domain''s schools', $q$select string_agg(slug, ',' order by slug) from public.school_choices()$q$, 'm-a,m-b');
select pg_temp.errs('M7 a school outside the domain cannot be picked', $q$select public.claim_person({C})$q$, 'domain_not_allowed');
select pg_temp.eq('M8 a pick nobody rostered waits as pending', $q$select (select school_id = {B} and status = 'pending' from public.claim_person({B}))$q$, 'true');
select pg_temp.eq('M9 pending reads no school', $q$select public.current_school_id() is null$q$, 'true');
select pg_temp.eq('M10 pending reads no shifts', $q$select count(*)::text from public.shifts$q$, '0');

-- ===================================================================== two memberships: switching

select pg_temp.as_('twin');
select pg_temp.errs('M11 rostered in two schools asks to pick', $q$select public.claim_person()$q$, 'pick_school');
select pg_temp.eq('M12 the picker lists both rosters', $q$select string_agg(slug, ',' order by slug) from public.school_choices()$q$, 'm-a,m-b');
select pg_temp.eq('M13 picking A opens A', $q$select (select school_id = {A} from public.claim_person({A}))$q$, 'true');
select pg_temp.eq('M14 later sign-ins stay in A without a picker', $q$select (select school_id = {A} from public.claim_person())$q$, 'true');
select pg_temp.eq('M15 A sees only A''s shifts', $q$select bool_and(school_id = {A})::text || count(*) from public.shifts$q$, 'true1');
select pg_temp.eq('M16 switching to B moves the active school', $q$select (select school_id = {B} from public.switch_school({B}))$q$, 'true');
select pg_temp.eq('M17 B sees only B''s shifts', $q$select bool_and(school_id = {B})::text || count(*) from public.shifts$q$, 'true1');
select pg_temp.eq('M18 the login holds one active row', $q$select count(*)::text from public.people where auth_user_id = auth.uid()$q$, '1');
select pg_temp.errs('M19 switching to a school it is not in is refused', $q$select public.switch_school({C})$q$, 'not_a_member');
select pg_temp.eq('M20 both memberships stay', $q$select count(*)::text from public.memberships$q$, '2');

select pg_temp.as_('boss');
select pg_temp.eq('M21 the rostered admin claims A', $q$select (select school_id = {A} and is_admin from public.claim_person())$q$, 'true');
select pg_temp.eq('M22 an admin of A cannot see B''s memberships', $q$select count(*)::text from public.memberships where school_id = {B}$q$, '0');
select pg_temp.eq('M23 an admin of A reads only A''s people', $q$select count(*)::text from public.people where school_id = {B}$q$, '0');

select pg_temp.eq('M23a a member of A sees B as a choice too', $q$select string_agg(slug || active, ',' order by slug) from public.school_choices()$q$, 'm-atrue,m-bfalse');
select pg_temp.eq('M23b joining B from the domain waits as pending', $q$select (select school_id = {B} and status = 'pending' from public.claim_person({B}))$q$, 'true');
select pg_temp.eq('M23c and switching back to A restores admin', $q$select (select is_admin from public.claim_person({A}))::text$q$, 'true');
select pg_temp.eq('M23d and the admin check reads A again', $q$select public.is_admin()::text$q$, 'true');

-- ===================================================================== review findings

-- A school that disables the login must not strand it: sign-in falls back to a school where it is active.
select pg_temp.as_('twin');
select pg_temp.eq('M23i twin opens B', $q$select (select school_id = {B} from public.switch_school({B}))$q$, 'true');
select pg_temp.back();
update public.people set status = 'disabled' where auth_user_id = pg_temp.f('a_twin');
select pg_temp.as_('twin');
select pg_temp.eq('M23j a disabled active school falls back to the other membership', $q$select (select school_id = {A} and status = 'active' from public.claim_person())$q$, 'true');
select pg_temp.back();

-- Staff-only shifts never reach the public front page.
update public.events set audience = 'staff' where school_id = pg_temp.f('B');
select pg_temp.as_anon();
select pg_temp.eq('M23k a staff-only event stays off the front page', $q$select count(*)::text from public.front_page_shifts('m-b')$q$, '0');
select pg_temp.back();
update public.events set audience = 'students' where school_id = pg_temp.f('B');

-- ===================================================================== import undo

-- An imported person that a login holds as a non-active membership must survive the undo.
select pg_temp.back();
select pg_temp.login('imp', 'imp@kids.ab-dist.invalid');
do $$
declare v_run uuid; v_kept uuid; v_gone uuid;
begin
  insert into public.import_runs (school_id, kind, source_sha256, status)
  values (pg_temp.f('A'), 'sug', 'm-undo', 'applied') returning id into v_run;
  insert into public.people (school_id, email, full_name, role, import_run_id, import_key)
  values (pg_temp.f('A'), 'imp@kids.ab-dist.invalid', 'Imp', 'student', v_run, 'p_kept') returning id into v_kept;
  insert into public.people (school_id, email, full_name, role, import_run_id, import_key)
  values (pg_temp.f('A'), 'gone@kids.ab-dist.invalid', 'Gone', 'student', v_run, 'p_gone') returning id into v_gone;
  insert into public.memberships (auth_user_id, school_id, person_id) values (pg_temp.f('a_imp'), pg_temp.f('A'), v_kept);
  perform pg_temp.put('run', v_run); perform pg_temp.put('kept', v_kept); perform pg_temp.put('gone', v_gone);
end $$;
select pg_temp.as_('boss');
select pg_temp.eq('M23e undoing an import reports the people it deleted', $q$select (public.undo_import({run}, 'test') ->> 'people')$q$, '1');
select pg_temp.back();
select pg_temp.eq('M23f the held person keeps its row and membership', $q$select (select count(*) from public.people where id = {kept})::text
  || (select count(*) from public.memberships where person_id = {kept})$q$, '11');
select pg_temp.eq('M23g and loses only the import tag', $q$select (import_run_id is null)::text from public.people where id = {kept}$q$, 'true');
select pg_temp.eq('M23h an unheld imported person is deleted', $q$select count(*)::text from public.people where id = {gone}$q$, '0');

-- ===================================================================== domain lock

select pg_temp.as_('boss');
select pg_temp.errs('M24 an admin cannot change the student domains', $q$update public.schools set student_domains = array['x.invalid'] where id = {A}$q$, 'permission denied for table schools');
select pg_temp.errs('M25 nor the staff domains', $q$update public.schools set staff_domains = array['x.invalid'] where id = {A}$q$, 'permission denied for table schools');
select pg_temp.eq('M26 but still edits the name', $q$with u as (update public.schools set name = 'School A2' where id = {A} returning 1) select count(*)::text from u$q$, '1');

-- A definer function acting for an admin is stopped by the trigger, not only by the grant.
select pg_temp.back();
create function pg_temp.sneak(p uuid) returns void language plpgsql security definer as $$
begin update public.schools set staff_domains = array['x.invalid'] where id = p; end $$;
grant execute on function pg_temp.sneak(uuid) to authenticated;
select pg_temp.as_('boss');
select pg_temp.errs('M27 a definer path for a signed-in admin is locked too', $q$select pg_temp.sneak({A})$q$, 'domains_locked');

select pg_temp.back();
select pg_temp.eq('M28 an operator may change domains', $q$with u as (update public.schools set staff_domains = array['ab-dist.invalid', 'new.invalid'] where id = {A} returning 1) select count(*)::text from u$q$, '1');
select pg_temp.errs('M29 a webmail domain is never a school domain', $q$update public.schools set student_domains = array['gmail.com'] where id = {A}$q$,
  'new row for relation "schools" violates check constraint "schools_no_webmail_domains"');
select pg_temp.errs('M30 not even on insert', $q$insert into public.schools (slug, name, staff_domains) values ('m-x', 'X', array['Outlook.com'])$q$,
  'new row for relation "schools" violates check constraint "schools_no_webmail_domains"');

-- ===================================================================== front page

select pg_temp.as_anon();
select pg_temp.eq('M31 anon front page reads one school by slug', $q$select count(*)::text from public.front_page_shifts('m-b')$q$, '1');
select pg_temp.eq('M32 and only that school''s shifts', $q$select string_agg(title, ',') from public.front_page_shifts('m-b')$q$, 'Event B');
select pg_temp.eq('M33 an unknown slug reads nothing', $q$select count(*)::text from public.front_page_shifts('nope')$q$, '0');
select pg_temp.errs('M34 the unscoped version is gone', $q$select * from public.front_page_shifts(null::text, 1)$q$,
  'function public.front_page_shifts(text, integer) does not exist');
select pg_temp.eq('M35 the sign-in form reads the domains, students first', $q$select (array_agg(kind))[1] from public.sign_in_domains()$q$, 'student');
set local role service_role;
select pg_temp.eq('M36 a twin email passes the sign-in precheck', $q$select public.sign_in_check('twin@kids.ab-dist.invalid', 'h') ->> 'status'$q$, 'ok');

-- ===================================================================== summary

select pg_temp.back();
\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'membership: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
