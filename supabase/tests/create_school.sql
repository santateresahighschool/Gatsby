-- Self-serve create_school() and the sign-in precheck for unknown school domains (migration 20270107100000_create_school, ADR 0041).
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

select pg_temp.login('amy', 'amy@sunrise-dist.invalid');
select pg_temp.login('bo', 'bo@sunrise-dist.invalid');
select pg_temp.login('gmail', 'someone@gmail.com');
select pg_temp.login('rostered', 'rostered@old-dist.invalid');

insert into public.schools (slug, name, student_domains, staff_domains)
values ('old-school', 'Old School', array['old-dist.invalid'], array['old-dist.invalid']);
select pg_temp.put('OLD', (select id from public.schools where slug = 'old-school'));
insert into public.people (school_id, email, full_name, role, grade)
values (pg_temp.f('OLD'), 'rostered@old-dist.invalid', 'Rostered', 'student', 10);

-- ===================================================================== happy path

select pg_temp.as_('amy');
select pg_temp.eq('C1 a school is created and its owner opens it as an admin', $q$select (select is_admin and role = 'staff' and status = 'active' and auth_user_id = auth.uid() from public.create_school('  Sunrise   High ', 'America/Los_Angeles', true, ' Sunrise-HS '))$q$, 'true');
select pg_temp.eq('C2 the name is trimmed and the slug lowercased and trimmed', $q$select name || '|' || slug || '|' || timezone from public.schools where id = public.current_school_id()$q$, 'Sunrise High|sunrise-hs|America/Los_Angeles');
select pg_temp.eq('C3 the staff domain is the creator''s and student domains start empty', $q$select student_domains::text || staff_domains::text from public.schools where id = public.current_school_id()$q$, '{}{sunrise-dist.invalid}');
select pg_temp.eq('C4 the attestation is stored with creator, terms version and time', $q$select (created_by = auth.uid() and terms_version is not null and attested_at > now() - interval '1 minute')::text from public.schools where id = public.current_school_id()$q$, 'true');
select pg_temp.eq('C5 the new school is the active one and the creator is its admin', $q$select (public.is_admin() and public.can('people'))::text$q$, 'true');
select pg_temp.eq('C6 a membership records it', $q$select count(*)::text from public.memberships where auth_user_id = auth.uid()$q$, '1');
select pg_temp.eq('C7 the picker lists it as active', $q$select string_agg(slug || active, ',') from public.school_choices()$q$, 'sunrise-hstrue');
select pg_temp.errs('C8 the creator cannot widen the domains afterwards', $q$update public.schools set staff_domains = array['x.invalid'] where id = public.current_school_id()$q$, 'permission denied for table schools');
select pg_temp.errs('C9 nor rewrite the stored attestation', $q$update public.schools set attested_at = null where id = public.current_school_id()$q$, 'permission denied for table schools');

select pg_temp.as_('bo');
select pg_temp.eq('C10 a second school with the same name and no slug gets the initials', $q$select (select is_admin from public.create_school('Sunrise High', 'America/Chicago', true))::text$q$, 'true');
select pg_temp.eq('C10b and its slug is the initials of the name', $q$select slug from public.schools where id = public.current_school_id()$q$, 'sh');
select pg_temp.eq('C11 and sees only its own school', $q$select count(*)::text from public.schools$q$, '1');

-- A login already in a school keeps that membership and moves to the new one.
select pg_temp.as_('rostered');
select pg_temp.eq('C12 a rostered login opens its school first', $q$select (select school_id = {OLD} from public.claim_person())$q$, 'true');
select pg_temp.eq('C13 starting a school moves the active school', $q$select (select school_id <> {OLD} and is_admin from public.create_school('Second Campus', 'UTC', true))$q$, 'true');
select pg_temp.eq('C14 the old membership stays and one row holds the login', $q$select (select count(*) from public.memberships where auth_user_id = auth.uid())::text || (select count(*) from public.people where auth_user_id = auth.uid())::text$q$, '21');
select pg_temp.eq('C15 the old school is still one tap away', $q$select (select school_id = {OLD} from public.switch_school({OLD}))$q$, 'true');

-- ===================================================================== each code

select pg_temp.as_('gmail');
select pg_temp.errs('C16 a webmail address cannot start a school', $q$select public.create_school('Gmail High', 'UTC', true)$q$, 'webmail_domain');

select pg_temp.as_('amy');
select pg_temp.errs('C17 the attestation is required', $q$select public.create_school('No Attest', 'UTC', false)$q$, 'attest_required');
select pg_temp.errs('C18 and a null attestation is not a yes', $q$select public.create_school('No Attest', 'UTC', null)$q$, 'attest_required');
select pg_temp.errs('C19 the timezone must be a real IANA name', $q$select public.create_school('Bad Zone', 'Mars/Olympus', true)$q$, 'bad_timezone');
select pg_temp.errs('C20 a missing timezone is refused too', $q$select public.create_school('Bad Zone', null, true)$q$, 'bad_timezone');
select pg_temp.errs('C21 a blank name is refused', $q$select public.create_school('   ', 'UTC', true)$q$, 'bad_name');
select pg_temp.errs('C22 an over-long name is refused', $q$select public.create_school(repeat('x', 81), 'UTC', true)$q$, 'bad_name');
select pg_temp.eq('C23 refusals create nothing', $q$select count(*)::text from public.memberships where auth_user_id = auth.uid()$q$, '1');

select pg_temp.eq('C24 a login may create three schools', $q$select (select count(*) from (select public.create_school('Amy ' || g, 'UTC', true) from generate_series(1, 2) g) x)::text$q$, '2');
select pg_temp.errs('C25 the fourth is refused', $q$select public.create_school('Amy 4', 'UTC', true)$q$, 'too_many_schools');
select pg_temp.errs('C25d a reserved word is not a school', $q$select public.create_school('Amy Admin', 'UTC', true, 'admin')$q$, 'bad_slug');
select pg_temp.errs('C25e one letter is too short', $q$select public.create_school('Amy One', 'UTC', true, 'a')$q$, 'bad_slug');
select pg_temp.errs('C25f twenty-one letters are too long', $q$select public.create_school('Amy Long', 'UTC', true, repeat('a', 21))$q$, 'bad_slug');
select pg_temp.errs('C25g a hyphen cannot lead', $q$select public.create_school('Amy Dash', 'UTC', true, '-ab')$q$, 'bad_slug');
select pg_temp.errs('C25h or double up', $q$select public.create_school('Amy Dash', 'UTC', true, 'a--b')$q$, 'bad_slug');
select pg_temp.errs('C25i or carry a dot or space', $q$select public.create_school('Amy Dot', 'UTC', true, 'a.b')$q$, 'bad_slug');
select pg_temp.eq('C25j the status check says free, taken or bad', $q$select public.school_slug_status('lhs') || public.school_slug_status('Sunrise-HS') || public.school_slug_status('www') || public.school_slug_status('x')$q$, 'freetakenbadbad');

select pg_temp.as_('rostered');
select pg_temp.errs('C25b the slug must be free', $q$select public.create_school('Amy Dup', 'UTC', true, 'sunrise-hs')$q$, 'slug_taken');
select pg_temp.errs('C25c and the same slug in capitals is the same slug', $q$select public.create_school('Amy Dup', 'UTC', true, 'SUNRISE-HS')$q$, 'slug_taken');
select public.create_school('Lincoln High School', 'UTC', true);
select pg_temp.eq('C25k with no slug the initials of every word are used', $q$select slug from public.schools where id = public.current_school_id()$q$, 'lhs');
select public.create_school('W W W', 'UTC', true);
select pg_temp.eq('C25l and a reserved word gets the next number', $q$select slug from public.schools where id = public.current_school_id()$q$, 'www2');

select pg_temp.as_('bo');
select pg_temp.eq('C26 the cap is per login', $q$select (select is_admin from public.create_school('Bo Again', 'UTC', true))::text$q$, 'true');

-- Signed in with no email at all, and signed out.
select pg_temp.back();
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select pg_temp.errs('C27 no session is refused', $q$select public.create_school('Ghost', 'UTC', true)$q$, 'not_signed_in');
select pg_temp.as_anon();
select pg_temp.errs('C28 anon cannot call it at all', $q$select public.create_school('Ghost', 'UTC', true)$q$, 'permission denied for function create_school');

-- ===================================================================== sign-in for a new school's first admin

select pg_temp.errs('C28b anon cannot run the precheck itself (ADR 0061)', $q$select public.sign_in_check('new@brand-new.invalid', 'h1')$q$, 'permission denied for function sign_in_check');
-- Only the server calls the precheck, with the hash of the address it saw.
select pg_temp.back();
set local role service_role;
select pg_temp.eq('C29 an unknown school domain may get a code', $q$select public.sign_in_check('new@brand-new.invalid', 'h1') ->> 'status'$q$, 'ok');
select pg_temp.eq('C30 a webmail address that is on no roster may not', $q$select public.sign_in_check('someone@gmail.com', 'h1') ->> 'status'$q$, 'domain_not_allowed');
select pg_temp.eq('C31 a malformed address still may not', $q$select public.sign_in_check('nope', 'h1') ->> 'status'$q$, 'domain_not_allowed');
select pg_temp.eq('C32 a rostered address still passes', $q$select public.sign_in_check('rostered@old-dist.invalid', 'h2') ->> 'status'$q$, 'ok');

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
  if v_fail > 0 then raise exception 'create_school: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
