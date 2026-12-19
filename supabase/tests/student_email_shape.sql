-- The student address shape the sign-in form reads (migration 20270104100000_student_email_shape, ADR 0047).
-- Self-asserting, always rolls back. Addresses end in .invalid.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
grant all on res to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

create function pg_temp.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  execute p_sql into r;
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'null') || ', want ' || coalesce(p_expected, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

insert into public.schools (slug, name, student_domains, staff_domains, student_email_shape)
values ('shape-a', 'Shape A', '{kids.shape-a.invalid}', '{staff.shape-a.invalid}', '^[a-z]+[0-9]{4}$'),
       ('shape-b', 'Shape B', '{kids.shape-b.invalid}', '{staff.shape-b.invalid}', null);

set local role anon;
select pg_temp.eq('S1 a student domain publishes its shape', $q$select shape from public.sign_in_domains() where domain = 'kids.shape-a.invalid'$q$, '^[a-z]+[0-9]{4}$');
select pg_temp.eq('S2 a school with no shape publishes none', $q$select coalesce(shape, 'none') from public.sign_in_domains() where domain = 'kids.shape-b.invalid'$q$, 'none');
select pg_temp.eq('S3 staff domains never carry a shape', $q$select coalesce(shape, 'none') from public.sign_in_domains() where domain = 'staff.shape-a.invalid'$q$, 'none');
select pg_temp.eq('S4 students still sort first', $q$select (array_agg(kind))[1] from public.sign_in_domains()$q$, 'student');
set local role service_role;
select pg_temp.eq('S5 a shape never blocks the precheck', $q$select public.sign_in_check('jsmith@kids.shape-a.invalid', 'h') ->> 'status'$q$, 'ok');
reset role;

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'student_email_shape: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
