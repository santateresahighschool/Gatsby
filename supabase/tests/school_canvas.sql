-- Admins connect Canvas and the school remembers its article (migration 20270109140000_school_canvas_and_source, ADR 0056).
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

select pg_temp.login('ada', 'ada@lakeside.invalid');
select pg_temp.login('ben', 'ben@lakeside.invalid');
select pg_temp.login('cy', 'cy@lakeside.invalid');
select pg_temp.login('other', 'other@far.invalid');

insert into public.schools (slug, name, timezone, student_domains, staff_domains)
values ('lakeside', 'Lakeside', 'America/Los_Angeles', array['students.lakeside.invalid'], array['lakeside.invalid']),
       ('far-away', 'Far Away', 'America/New_York', '{}', array['far.invalid']);
select pg_temp.put('LAKE', (select id from public.schools where slug = 'lakeside'));
select pg_temp.put('FAR', (select id from public.schools where slug = 'far-away'));
insert into public.people (school_id, auth_user_id, email, full_name, role, is_admin, status) values
  (pg_temp.f('LAKE'), pg_temp.f('a_ada'), 'ada@lakeside.invalid', 'Ada', 'staff', true, 'active'),
  (pg_temp.f('LAKE'), pg_temp.f('a_ben'), 'ben@lakeside.invalid', 'Ben', 'staff', false, 'active'),
  (pg_temp.f('LAKE'), pg_temp.f('a_cy'), 'cy@lakeside.invalid', 'Cy', 'staff', true, 'active'),
  (pg_temp.f('FAR'), pg_temp.f('a_other'), 'other@far.invalid', 'Other', 'staff', true, 'active');

-- ===================================================================== save and read

select pg_temp.as_('ada');
select pg_temp.eq('C1 an admin saves the connection, the address is cleaned', $q$select public.save_school_canvas(' https://Lakeside.Instructure.com/ ', 123, '  Hours 2026 ', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')::text$q$, '');
select pg_temp.eq('C2 the row holds the cleaned values', $q$select base_url || '|' || course_id || '|' || course_name from public.school_canvas$q$, 'https://lakeside.instructure.com|123|Hours 2026');
select pg_temp.eq('C3 the admin reads only the safe columns', $q$select count(*)::text from (select school_id, base_url, course_id, course_name, validated_at from public.school_canvas) x$q$, '1');
select pg_temp.errs('C4 the sealed token is not readable by a signed-in user', $q$select token_sealed from public.school_canvas$q$, 'permission denied for table school_canvas');
select pg_temp.errs('C4b nor through select *', $q$select * from public.school_canvas$q$, 'permission denied for table school_canvas');
select pg_temp.eq('C5 saving again replaces the one row', $q$select public.save_school_canvas('https://lakeside.instructure.com', 456, 'Hours 2027', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')::text$q$, '');
select pg_temp.eq('C5b still one row, new course', $q$select count(*) || '|' || max(course_id) from public.school_canvas$q$, '1|456');
select pg_temp.back();
select pg_temp.eq('C6 the service role holds the token', $q$select token_sealed from public.school_canvas where school_id = {LAKE}$q$, 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc');

-- ===================================================================== who may see it

select pg_temp.as_('other');
select pg_temp.eq('C7 another school''s admin cannot see the row', $q$select count(*)::text from public.school_canvas$q$, '0');
select pg_temp.eq('C7b their own school has none yet', $q$select count(*)::text from public.school_canvas where school_id = {FAR}$q$, '0');
select pg_temp.back();

select pg_temp.as_('ben');
select pg_temp.eq('C8 a staff member without admin power sees nothing', $q$select count(*)::text from public.school_canvas$q$, '0');
select pg_temp.errs('C9 and cannot save', $q$select public.save_school_canvas('https://x.instructure.com', 1, 'X', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')$q$, 'not_an_admin');
select pg_temp.errs('C10 or remove', $q$select public.remove_school_canvas()$q$, 'not_an_admin');
select pg_temp.back();

select pg_temp.as_anon();
select pg_temp.errs('C11 anon cannot save', $q$select public.save_school_canvas('https://x.instructure.com', 1, 'X', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')$q$, 'permission denied for function save_school_canvas');
select pg_temp.errs('C11b nor read', $q$select count(*) from public.school_canvas$q$, 'permission denied for table school_canvas');
select pg_temp.back();

-- ===================================================================== each code

select pg_temp.as_('ada');
select pg_temp.errs('C12 an address that is not https is refused', $q$select public.save_school_canvas('http://x.instructure.com', 1, 'X', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')$q$, 'bad_canvas_url');
select pg_temp.errs('C13 so is a path or a port in it', $q$select public.save_school_canvas('https://x.instructure.com:8443/courses/1', 1, 'X', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')$q$, 'bad_canvas_url');
select pg_temp.errs('C13b and a missing address', $q$select public.save_school_canvas(null, 1, 'X', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')$q$, 'bad_canvas_url');
select pg_temp.errs('C14 a course number must be positive', $q$select public.save_school_canvas('https://x.instructure.com', 0, 'X', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')$q$, 'bad_course');
select pg_temp.errs('C15 and the course needs a name', $q$select public.save_school_canvas('https://x.instructure.com', 1, '  ', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')$q$, 'bad_course');
select pg_temp.back();
select pg_temp.eq('C16 refusals change nothing', $q$select course_id::text from public.school_canvas where school_id = {LAKE}$q$, '456');

select pg_temp.as_('ada');
select pg_temp.eq('C17 remove deletes the row and its token', $q$select public.remove_school_canvas()::text$q$, '');
select pg_temp.back();
select pg_temp.eq('C18 gone', $q$select count(*)::text from public.school_canvas where school_id = {LAKE}$q$, '0');


-- ===================================================================== the holder, the target and who may send grades (ADR 0079)

select pg_temp.as_('ada');
select pg_temp.eq('H1 ada connects and holds it', $q$select public.save_school_canvas('https://lakeside.instructure.com', 77, 'Leadership', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')::text$q$, '');
select pg_temp.eq('H2 she is the holder and can send', $q$select (public.canvas_access() ->> 'holder') || (public.canvas_access() ->> 'can_send')$q$, 'truetrue');
select pg_temp.eq('H3 the holder sees the other admin, not herself, not staff', $q$select jsonb_array_length(public.canvas_access() -> 'admins')::text || (public.canvas_access() -> 'admins' -> 0 ->> 'name')$q$, '1Cy');
select pg_temp.eq('H4 she picks the target', $q$select public.set_canvas_target(555, 'Service hours')::text$q$, '');
select pg_temp.eq('H5 and it reads back', $q$select public.canvas_access() -> 'target' ->> 'name'$q$, 'Service hours');
select pg_temp.errs('H6 a target needs a name', $q$select public.set_canvas_target(556, ' ')$q$, 'bad_assignment');
select pg_temp.back();

select pg_temp.as_('cy');
select pg_temp.eq('H7 another admin is not the holder and cannot send yet', $q$select (public.canvas_access() ->> 'holder') || (public.canvas_access() ->> 'can_send') || (public.canvas_access() ->> 'holder_name')$q$, 'falsefalseAda');
select pg_temp.eq('H7b the other admin sees no admin list', $q$select jsonb_array_length(public.canvas_access() -> 'admins')::text$q$, '0');
select pg_temp.eq('H7c can_send_canvas_grades is false', $q$select public.can_send_canvas_grades()::text$q$, 'false');
select pg_temp.errs('H8 cannot replace the token', $q$select public.save_school_canvas('https://lakeside.instructure.com', 77, 'Leadership', 'v1.xxxxxxxxxxxx.yyyyyyyyyyyy.zzzzzzzzzzzz')$q$, 'not_token_holder');
select pg_temp.errs('H9 cannot disconnect', $q$select public.remove_school_canvas()$q$, 'not_token_holder');
select pg_temp.errs('H10 cannot change the target', $q$select public.set_canvas_target(1, 'Mine')$q$, 'not_token_holder');
select pg_temp.errs('H11 cannot grant themselves', $q$select public.set_canvas_sender(pg_temp.f('PCY'), true)$q$, 'not_token_holder');
select pg_temp.back();

select pg_temp.as_('ada');
select pg_temp.put('PCY', (select id from public.people where email = 'cy@lakeside.invalid'));
select pg_temp.put('PADA', (select id from public.people where email = 'ada@lakeside.invalid'));
select pg_temp.put('PBEN', (select id from public.people where email = 'ben@lakeside.invalid'));
select pg_temp.eq('H12 ada lets cy send grades', $q$select public.set_canvas_sender({PCY}, true)::text$q$, '');
select pg_temp.errs('H13 never herself', $q$select public.set_canvas_sender({PADA}, true)$q$, 'bad_sender');
select pg_temp.errs('H14 never someone who is not an admin', $q$select public.set_canvas_sender({PBEN}, true)$q$, 'bad_sender');
select pg_temp.back();

select pg_temp.as_('cy');
select pg_temp.eq('H15 cy can now send, and still is not the holder', $q$select (public.canvas_access() ->> 'holder') || (public.canvas_access() ->> 'can_send') || public.can_send_canvas_grades()::text$q$, 'falsetruetrue');
select pg_temp.errs('H16 and still cannot read the token', $q$select token_sealed from public.school_canvas$q$, 'permission denied for table school_canvas');
select pg_temp.errs('H16b or the grants table', $q$select count(*) from public.school_canvas_senders$q$, 'permission denied for table school_canvas_senders');
select pg_temp.back();

select pg_temp.as_('ada');
select pg_temp.eq('H17 she takes it back', $q$select public.set_canvas_sender({PCY}, false)::text$q$, '');
select pg_temp.eq('H18 a new course clears the target', $q$select public.save_school_canvas('https://lakeside.instructure.com', 78, 'Other', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb.cccccccccccc')::text$q$, '');
select pg_temp.eq('H18b it is gone', $q$select coalesce(public.canvas_access() -> 'target' ->> 'name', 'none')$q$, 'none');
select pg_temp.eq('H19 disconnecting clears everything', $q$select public.remove_school_canvas()::text$q$, '');
select pg_temp.eq('H20 not connected reads as such', $q$select public.canvas_access() ->> 'connected'$q$, 'false');
select pg_temp.errs('H21 no target without a connection', $q$select public.set_canvas_target(1, 'x')$q$, 'not_connected');
select pg_temp.back();

select pg_temp.as_('ben');
select pg_temp.errs('H22 staff without admin power cannot read access', $q$select public.canvas_access()$q$, 'not_an_admin');
select pg_temp.back();

-- ===================================================================== the article a school came from

select pg_temp.as_('ada');
select pg_temp.eq('S1 an admin sets the source', $q$select public.set_school_source('canvas-hours-guide')::text$q$, '');
select pg_temp.eq('S2 it is stored', $q$select source from public.schools where id = {LAKE}$q$, 'canvas-hours-guide');
select pg_temp.eq('S3 it is set once, a second call changes nothing', $q$select public.set_school_source('other-article')::text$q$, '');
select pg_temp.eq('S3b still the first', $q$select source from public.schools where id = {LAKE}$q$, 'canvas-hours-guide');
select pg_temp.back();

select pg_temp.as_('other');
select pg_temp.eq('S4 an unknown shape is ignored, never an error', $q$select public.set_school_source('Not A Slug!')::text$q$, '');
select pg_temp.eq('S4b and stores nothing', $q$select coalesce(source, 'none') from public.schools where id = {FAR}$q$, 'none');
select pg_temp.eq('S5 each school keeps its own', $q$select public.set_school_source('signups-guide')::text$q$, '');
select pg_temp.back();
select pg_temp.eq('S5b far away has its own source', $q$select source from public.schools where id = {FAR}$q$, 'signups-guide');

select pg_temp.as_('ben');
select pg_temp.errs('S6 a staff member without admin power is refused', $q$select public.set_school_source('x-article')$q$, 'not_an_admin');
select pg_temp.back();
select pg_temp.as_anon();
select pg_temp.errs('S7 anon cannot call it', $q$select public.set_school_source('x-article')$q$, 'permission denied for function set_school_source');
select pg_temp.errs('S8 the source cannot be written straight into the table', $q$update public.schools set source = 'hack'$q$, 'permission denied for table schools');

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
  if v_fail > 0 then raise exception 'school_canvas: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
