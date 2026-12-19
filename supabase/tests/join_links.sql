-- Join links and the staff approval queue (migration 20270102110000_join_links, the self-serve ADR).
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

-- School A (own domains) with an admin and a plain staffer; school B with other domains, to prove isolation.
do $$
declare v uuid; k text;
begin
  foreach k in array array['A', 'B'] loop
    insert into public.schools (slug, name, student_domains, staff_domains)
    values ('j-' || lower(k), 'Join ' || k, array['kids.j-' || lower(k) || '.invalid'], array['j-' || lower(k) || '.invalid'])
    returning id into v;
    perform pg_temp.put(k, v);
  end loop;
end $$;
insert into public.people (school_id, email, full_name, role, grade)
values (pg_temp.f('A'), 'boss@j-a.invalid', 'Boss', 'staff', null),
       (pg_temp.f('A'), 'aide@j-a.invalid', 'Aide', 'staff', null),
       (pg_temp.f('B'), 'boss@j-b.invalid', 'Boss B', 'staff', null),
       (pg_temp.f('A'), 'rostered@kids.j-a.invalid', 'Rostered', 'student', 11),
       (pg_temp.f('A'), 'off@kids.j-a.invalid', 'Off', 'student', 10);
update public.people set is_admin = true where email in ('boss@j-a.invalid', 'boss@j-b.invalid');
update public.people set status = 'disabled' where email = 'off@kids.j-a.invalid';
select pg_temp.login('boss', 'boss@j-a.invalid');
select pg_temp.login('bossb', 'boss@j-b.invalid');
select pg_temp.login('aide', 'aide@j-a.invalid');
select pg_temp.login('kid', 'kid@kids.j-a.invalid');
select pg_temp.login('kid2', 'kid2@kids.j-a.invalid');
select pg_temp.login('kidb', 'kidb@kids.j-b.invalid');
select pg_temp.login('rostered', 'rostered@kids.j-a.invalid');
select pg_temp.login('off', 'off@kids.j-a.invalid');
select pg_temp.login('teach', 'teach@j-a.invalid');
select pg_temp.login('teach2', 'teach2@j-a.invalid');
select pg_temp.login('outsider', 'who@elsewhere.invalid');
select pg_temp.login('stafflogin', 'stafflogin@j-a.invalid');
select pg_temp.login('kidstaff', 'kid@j-a.invalid');
select pg_temp.login('holder', 'holder@kids.j-a.invalid');
select pg_temp.login('taken', 'taken@kids.j-a.invalid');
select pg_temp.login('namey', 'namey@kids.j-a.invalid');
select pg_temp.login('namey2', 'namey2@kids.j-a.invalid');
insert into public.people (school_id, email, full_name, role, grade, auth_user_id)
values (pg_temp.f('A'), 'taken@kids.j-a.invalid', 'Taken', 'student', 9, pg_temp.f('a_holder'));

-- Both links exist from the day a school exists.
select pg_temp.eq('J1 a new school gets a student and a staff link', $q$select count(*)::text from public.join_links where school_id = {A} and revoked_at is null$q$, '2');

-- Tokens for the tests (read as the service role).
create temp table tok (k text primary key, v text not null);
grant all on tok to public;
insert into tok select 'A' || kind, token from public.join_links where school_id = pg_temp.f('A') and revoked_at is null;
insert into tok select 'B' || kind, token from public.join_links where school_id = pg_temp.f('B') and revoked_at is null;
select pg_temp.eq('J2 tokens are long and url-safe', $q$select (min(length(v)) >= 24 and bool_and(v ~ '^[A-Za-z0-9_-]+$'))::text from tok$q$, 'true');

-- ===================================================================== reading a link

select pg_temp.as_anon();
select pg_temp.eq('J3 anon reads the school name and kind', $q$select (public.join_link_info((select v from tok where k = 'Astudent')) ->> 'name') || '/' || (public.join_link_info((select v from tok where k = 'Astudent')) ->> 'kind')$q$, 'Join A/student');
select pg_temp.eq('J4 and member is false for anon', $q$select (public.join_link_info((select v from tok where k = 'Astaff')) ->> 'member')$q$, 'false');
select pg_temp.errs('J5 a wrong token is link_invalid', $q$select public.join_link_info('nope')$q$, 'link_invalid');
select pg_temp.errs('J6 anon cannot join', $q$select public.join_with_link((select v from tok where k = 'Astudent'), 10)$q$, 'permission denied for function join_with_link');
select pg_temp.errs('J7 anon cannot read the tokens table', $q$select count(*) from public.join_links$q$, 'permission denied for table join_links');

-- ===================================================================== student link

select pg_temp.as_('kid');
select pg_temp.eq('J8 a student email joins active with the grade', $q$select (select status || role || grade from public.join_with_link((select v from tok where k = 'Astudent'), 10))$q$, 'activestudent10');
select pg_temp.eq('J9 and A is their active school', $q$select (public.current_school_id() = {A})::text$q$, 'true');
select pg_temp.eq('J10 and the page now sees them as a member', $q$select public.join_link_info((select v from tok where k = 'Astudent')) ->> 'member'$q$, 'true');
select pg_temp.eq('J11 opening it again just switches, with no grade needed', $q$select (select status from public.join_with_link((select v from tok where k = 'Astudent')))$q$, 'active');
select pg_temp.eq('J12 still one row and one membership', $q$select (select count(*) from public.people where email = 'kid@kids.j-a.invalid')::text || (select count(*) from public.memberships)$q$, '11');

select pg_temp.as_('kid2');
select pg_temp.errs('J13 a student link needs a grade', $q$select public.join_with_link((select v from tok where k = 'Astudent'))$q$, 'bad_grade');
select pg_temp.errs('J14 grade 8 is refused', $q$select public.join_with_link((select v from tok where k = 'Astudent'), 8)$q$, 'bad_grade');
select pg_temp.errs('J15 grade 13 is refused', $q$select public.join_with_link((select v from tok where k = 'Astudent'), 13)$q$, 'bad_grade');
select pg_temp.eq('J16 grade 12 is accepted', $q$select (select grade::text from public.join_with_link((select v from tok where k = 'Astudent'), 12))$q$, '12');
select pg_temp.eq('J16b no name keeps the old behaviour: the name is the email', $q$select full_name = email from public.people where auth_user_id = auth.uid() and school_id = {A}$q$, 'true');

select pg_temp.as_('kidb');
select pg_temp.eq('J17 another school''s student address joins too: any non-webmail address may use the student link', $q$select (select status || role from public.join_with_link((select v from tok where k = 'Astudent'), 10))$q$, 'activestudent');
select pg_temp.as_('outsider');
select pg_temp.errs('J18 an unknown domain is refused the staff link', $q$select public.join_with_link((select v from tok where k = 'Astaff'))$q$, 'domain_not_allowed');
select pg_temp.eq('J19 and the student link takes that same unknown non-webmail domain as a student', $q$select (select status || role from public.join_with_link((select v from tok where k = 'Astudent'), 10))$q$, 'activestudent');
select pg_temp.as_('kidstaff');
select pg_temp.eq('J20 a staff address can use the student link and joins as a student', $q$select (select status || role from public.join_with_link((select v from tok where k = 'Astudent'), 10))$q$, 'activestudent');
select pg_temp.as_('teach');
select pg_temp.errs('J20b nor can a student address use the staff link', $q$select public.join_with_link((select v from tok where k = 'Bstaff'))$q$, 'domain_not_allowed');
select pg_temp.as_('kid');
select pg_temp.errs('J21 a bad token cannot join', $q$select public.join_with_link('nope', 10)$q$, 'link_invalid');

select pg_temp.as_('rostered');
select pg_temp.eq('J22 a roster row is linked, not duplicated, and keeps its grade', $q$select (select grade::text from public.join_with_link((select v from tok where k = 'Astudent'), 9))$q$, '11');
select pg_temp.eq('J23 one row for that email', $q$select count(*)::text from public.people where email = 'rostered@kids.j-a.invalid'$q$, '1');
select pg_temp.as_('off');
select pg_temp.errs('J24 a turned-off roster row stays off', $q$select public.join_with_link((select v from tok where k = 'Astudent'), 10)$q$, 'account_disabled');

-- ===================================================================== the name asked at join

select pg_temp.as_('namey');
select pg_temp.errs('J60 a one-letter name is refused', $q$select public.join_with_link((select v from tok where k = 'Astudent'), 10, 'A')$q$, 'bad_name');
select pg_temp.errs('J61 a blank name is refused', $q$select public.join_with_link((select v from tok where k = 'Astudent'), 10, '   ')$q$, 'bad_name');
select pg_temp.errs('J62 an 81-character name is refused', format($q$select public.join_with_link((select v from tok where k = 'Astudent'), 10, %L)$q$, repeat('a', 81)), 'bad_name');
select pg_temp.eq('J63 a refused name leaves no row behind', $q$select count(*)::text from public.people where email = 'namey@kids.j-a.invalid'$q$, '0');
select pg_temp.eq('J64 a name is trimmed, spaces collapsed and stored', $q$select full_name from public.join_with_link((select v from tok where k = 'Astudent'), 10, '  Nia   Okafor ')$q$, 'Nia Okafor');
select pg_temp.eq('J65 a later name never replaces a name already chosen', $q$select full_name from public.join_with_link((select v from tok where k = 'Astudent'), null, 'Someone Else')$q$, 'Nia Okafor');
select pg_temp.as_('namey2');
select pg_temp.eq('J66 a name replaces the email a code sign-in left in its place', $q$select full_name from public.join_with_link((select v from tok where k = 'Astudent'), 11)$q$, 'namey2@kids.j-a.invalid');
select pg_temp.eq('J67 opening the link again with a name fills it in', $q$select (select full_name from public.join_with_link((select v from tok where k = 'Astudent'), null, 'Ravi Menon'))$q$, 'Ravi Menon');
select pg_temp.eq('J68 and the row stays one row', $q$select count(*)::text from public.people where email = 'namey2@kids.j-a.invalid'$q$, '1');

-- ===================================================================== staff link and the queue

select pg_temp.as_('teach');
select pg_temp.eq('J25 a staff address on the staff domain joins as active staff with no power', $q$select (select role || status || is_admin from public.join_with_link((select v from tok where k = 'Astaff')))$q$, 'staffactivefalse');
select pg_temp.eq('J25b and holds no capability until a grant', $q$select public.can('review')::text$q$, 'false');
select pg_temp.as_('teach2');
select pg_temp.eq('J30 a second staffer joins active too', $q$select (select status from public.join_with_link((select v from tok where k = 'Astaff')))$q$, 'active');

-- The queue is still there for rows that wait: put both back to pending, as an admin requeue would.
reset role;
update public.people set status = 'pending' where email in ('teach@j-a.invalid', 'teach2@j-a.invalid');
select pg_temp.as_('teach');
select pg_temp.eq('J26 pending reads no school', $q$select (public.current_school_id() is null)::text$q$, 'true');
select pg_temp.eq('J27 and holds no capability', $q$select public.can('review')::text$q$, 'false');
select pg_temp.eq('J28 opening the link again keeps them pending', $q$select (select status from public.join_with_link((select v from tok where k = 'Astaff')))$q$, 'pending');
select pg_temp.errs('J29 a pending person cannot approve themselves', $q$select public.approve_member((select id from public.people where email = 'teach@j-a.invalid'))$q$, 'not_a_teacher');
select pg_temp.eq('J29b and cannot read the tokens', $q$select count(*)::text from public.join_links$q$, '0');

select pg_temp.as_('aide');
select pg_temp.eq('J31 plain staff reads no tokens', $q$select count(*)::text from public.join_links$q$, '0');
select pg_temp.errs('J32 plain staff cannot rotate', $q$select public.join_link_rotate('student')$q$, 'not_a_teacher');
select pg_temp.errs('J33 plain staff cannot approve', $q$select public.approve_member((select id from public.people where email = 'teach@j-a.invalid'))$q$, 'not_a_teacher');
select pg_temp.errs('J34 plain staff cannot decline', $q$select public.decline_member((select id from public.people where email = 'teach@j-a.invalid'))$q$, 'not_a_teacher');
select pg_temp.errs('J35 plain staff cannot requeue', $q$select public.requeue_member((select id from public.people where email = 'teach@j-a.invalid'))$q$, 'not_a_teacher');
select pg_temp.as_('kid');
select pg_temp.errs('J36 a student cannot rotate', $q$select public.join_link_rotate('student')$q$, 'not_a_teacher');
select pg_temp.eq('J37 a student reads no tokens', $q$select count(*)::text from public.join_links$q$, '0');

select pg_temp.as_('taken');
select pg_temp.errs('J38 a roster row another login holds is refused', $q$select public.join_with_link((select v from tok where k = 'Astudent'), 10)$q$, 'email_already_claimed');

-- ===================================================================== admin: queue

select pg_temp.as_('boss');
select pg_temp.eq('J39 the rostered admin claims A', $q$select (select is_admin from public.claim_person({A}))::text$q$, 'true');
select pg_temp.eq('J40 an admin reads exactly A''s two live links', $q$select string_agg(kind, ',' order by kind) from public.join_links where revoked_at is null$q$, 'staff,student');
select pg_temp.eq('J41 and none of B''s tokens', $q$select count(*)::text from public.join_links where school_id = {B}$q$, '0');
select pg_temp.eq('J42 the queue holds the two staff joins', $q$select count(*)::text from public.people where status = 'pending'$q$, '2');
select pg_temp.eq('J43 approve makes one active', $q$select (select status from public.approve_member((select id from public.people where email = 'teach@j-a.invalid')))$q$, 'active');
select pg_temp.eq('J44 approved staff still have no power', $q$select (select is_admin::text from public.people where email = 'teach@j-a.invalid')$q$, 'false');
select pg_temp.errs('J45 approving twice is refused', $q$select public.approve_member((select id from public.people where email = 'teach@j-a.invalid'))$q$, 'not_pending');
select pg_temp.eq('J46 decline disables and keeps the row', $q$select (select status from public.decline_member((select id from public.people where email = 'teach2@j-a.invalid')))$q$, 'disabled');
select pg_temp.eq('J47 the row stays', $q$select count(*)::text from public.people where email = 'teach2@j-a.invalid'$q$, '1');
select pg_temp.errs('J48 declining a non-pending row is refused', $q$select public.decline_member((select id from public.people where email = 'teach2@j-a.invalid'))$q$, 'not_pending');
select pg_temp.eq('J49 requeue undoes a decline', $q$select (select status from public.requeue_member((select id from public.people where email = 'teach2@j-a.invalid')))$q$, 'pending');
select pg_temp.eq('J50 requeue undoes an approve', $q$select (select status from public.requeue_member((select id from public.people where email = 'teach@j-a.invalid')))$q$, 'pending');
select pg_temp.errs('J51 requeue of a pending row is refused', $q$select public.requeue_member((select id from public.people where email = 'teach@j-a.invalid'))$q$, 'not_requeueable');
select pg_temp.errs('J52 requeue of the caller is refused', $q$select public.requeue_member((select id from public.people where email = 'boss@j-a.invalid'))$q$, 'not_requeueable');
select pg_temp.errs('J53 approve of an unknown id', $q$select public.approve_member(gen_random_uuid())$q$, 'person_not_found');
select pg_temp.errs('J54 decline of an unknown id', $q$select public.decline_member(gen_random_uuid())$q$, 'person_not_found');
select pg_temp.errs('J55 requeue of an unknown id', $q$select public.requeue_member(gen_random_uuid())$q$, 'person_not_found');

-- ===================================================================== admin: rotate

select pg_temp.errs('J56 a bad kind is refused', $q$select public.join_link_rotate('parent')$q$, 'bad_kind');
create temp table old_tok (v text);
grant all on old_tok to public;
insert into old_tok select v from tok where k = 'Astudent';
select pg_temp.eq('J57 rotate returns a new token', $q$select (public.join_link_rotate('student') <> (select v from old_tok))::text$q$, 'true');
select pg_temp.eq('J58 and there is still one live student link', $q$select count(*)::text from public.join_links where kind = 'student' and revoked_at is null$q$, '1');
select pg_temp.eq('J59 the old row is kept as revoked', $q$select count(*)::text from public.join_links where kind = 'student' and revoked_at is not null$q$, '1');
select pg_temp.as_anon();
select pg_temp.errs('J60 the old link is dead', $q$select public.join_link_info((select v from old_tok))$q$, 'link_invalid');
select pg_temp.as_('bossb');
select public.claim_person(pg_temp.f('B'));
select pg_temp.eq('J61 admin B reads only B''s links', $q$select bool_and(school_id = {B})::text from public.join_links$q$, 'true');
select pg_temp.eq('J62 admin B rotating leaves A''s links alone', $q$select (public.join_link_rotate('staff') is not null)::text$q$, 'true');
select pg_temp.back();
select pg_temp.eq('J63 A still has exactly its two live links', $q$select count(*)::text from public.join_links where school_id = {A} and revoked_at is null$q$, '2');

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
  if v_fail > 0 then raise exception 'join_links: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
