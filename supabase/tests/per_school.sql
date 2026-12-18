-- Per-school clock test (migration 20270102120000): _paper_month reads each school's own timezone. Self-asserting, always rolls back:
--   psql "$DB_URL" -f supabase/tests/per_school.sql

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void
language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

create function pg_temp.mk(p_key text, p_tz text) returns void language plpgsql as $$
declare v_id uuid;
begin
  insert into public.schools (slug, name, timezone)
  values ('per-school-' || p_key || '-' || substr(md5(random()::text), 1, 10), 'Per School ' || p_key, p_tz)
  returning id into v_id;
  insert into fx (k, v) values (p_key, v_id);
end $$;

create function pg_temp.month(p_key text, p_at timestamptz) returns date language sql as $$
  select public._paper_month((select v from fx where k = p_key), p_at)
$$;

select pg_temp.mk('la', 'America/Los_Angeles');
select pg_temp.mk('ny', 'America/New_York');
select pg_temp.mk('akl', 'Pacific/Auckland');

-- 2027-03-01 03:30 UTC is still Feb 28 evening in both American zones and already Mar 1 afternoon in Auckland.
select pg_temp.ck('paper month: Los Angeles is still February', pg_temp.month('la', '2027-03-01T03:30:00Z') = date '2027-02-01');
select pg_temp.ck('paper month: New York is still February', pg_temp.month('ny', '2027-03-01T03:30:00Z') = date '2027-02-01');
select pg_temp.ck('paper month: Auckland is already March', pg_temp.month('akl', '2027-03-01T03:30:00Z') = date '2027-03-01');
select pg_temp.ck('paper month: zones that disagree give different months',
  pg_temp.month('ny', '2027-03-01T03:30:00Z') <> pg_temp.month('akl', '2027-03-01T03:30:00Z'));

-- New York is three hours ahead of Los Angeles, so 05:00 UTC is midnight March 1 in New York and 9 PM February 28 in Los Angeles.
select pg_temp.ck('paper month: New York turns over before Los Angeles',
  pg_temp.month('ny', '2027-03-01T05:00:00Z') = date '2027-03-01' and pg_temp.month('la', '2027-03-01T05:00:00Z') = date '2027-02-01');

select pg_temp.ck('paper month: a school that does not exist has no month and no borrowed zone',
  public._paper_month(gen_random_uuid(), '2027-03-01T03:30:00Z') is null);

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'per_school: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
