-- Security baseline (migration 20270109120000_security_baseline, ADR 0061): grants and the per-domain school cap.
-- Self-asserting, always rolls back. Addresses end in .invalid.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

create function pg_temp.can(p_role text, p_fn text) returns boolean language sql as $$
  select has_function_privilege(p_role, p_fn, 'execute') $$;

-- ===================================================================== grants

select pg_temp.ck('G1 anon cannot run sign_in_check', not pg_temp.can('anon', 'public.sign_in_check(text,text)'));
select pg_temp.ck('G2 a signed-in login cannot either', not pg_temp.can('authenticated', 'public.sign_in_check(text,text)'));
select pg_temp.ck('G3 the server can', pg_temp.can('service_role', 'public.sign_in_check(text,text)'));
select pg_temp.ck('G4 anon cannot run the expiry sweep', not pg_temp.can('anon', 'public.log_expired_access()'));
select pg_temp.ck('G5 nor can a login', not pg_temp.can('authenticated', 'public.log_expired_access()'));
select pg_temp.ck('G6 anon cannot grant access', not pg_temp.can('anon', 'public.grant_access(uuid,text[],text,text,uuid,timestamptz,text)'));
select pg_temp.ck('G7 anon cannot set an admin', not pg_temp.can('anon', 'public.set_admin(uuid,boolean,text)'));
select pg_temp.ck('G8 admins still can', pg_temp.can('authenticated', 'public.set_admin(uuid,boolean,text)'));
select pg_temp.ck('G9 policy helpers stay callable', pg_temp.can('anon', 'public.is_admin()') and pg_temp.can('authenticated', 'public.can(text,uuid)'));

-- No callable SECURITY DEFINER function in public is left on PUBLIC's default EXECUTE (a null acl means the default).
-- Trigger functions are skipped: Postgres refuses to call them outside a trigger.
select pg_temp.ck('G10 no definer function is open to PUBLIC', not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype
     and (p.proacl is null or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE'))),
  (select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype
      and (p.proacl is null or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE'))));

-- ===================================================================== per-domain school cap

insert into auth.users (id, aud, role, email) values ('00000000-0000-4000-8000-00000000c0de', 'authenticated', 'authenticated', 'first@capped.invalid');

do $$
begin
  for i in 1..10 loop
    insert into public.schools (slug, name, timezone, student_domains, staff_domains, created_by)
    values ('capped-' || i, 'Capped ' || i, 'UTC', '{}', array['capped.invalid'], '00000000-0000-4000-8000-00000000c0de');
  end loop;
end $$;
select pg_temp.ck('D1 ten schools from one domain in a day are fine', (select count(*) from public.schools where staff_domains && array['capped.invalid']) = 10);

do $$
begin
  insert into public.schools (slug, name, timezone, student_domains, staff_domains, created_by)
  values ('capped-11', 'Capped 11', 'UTC', '{}', array['capped.invalid'], '00000000-0000-4000-8000-00000000c0de');
  perform pg_temp.ck('D2 the eleventh is refused', false, 'inserted');
exception when others then
  perform pg_temp.ck('D2 the eleventh is refused', sqlerrm = 'domain_busy', sqlerrm);
end $$;

insert into public.schools (slug, name, timezone, student_domains, staff_domains, created_by)
values ('other-dist', 'Other', 'UTC', '{}', array['other-dist.invalid'], '00000000-0000-4000-8000-00000000c0de');
select pg_temp.ck('D3 another domain is not held up', exists (select 1 from public.schools where slug = 'other-dist'));

update public.schools set created_at = now() - interval '2 days' where staff_domains && array['capped.invalid'];
insert into public.schools (slug, name, timezone, student_domains, staff_domains, created_by)
values ('capped-12', 'Capped 12', 'UTC', '{}', array['capped.invalid'], '00000000-0000-4000-8000-00000000c0de');
select pg_temp.ck('D4 the cap resets after a day', exists (select 1 from public.schools where slug = 'capped-12'));

insert into public.schools (slug, name, timezone, student_domains, staff_domains)
select 'seeded-' || i, 'Seeded ' || i, 'UTC', '{}', array['capped.invalid'] from generate_series(1, 12) i;
select pg_temp.ck('D5 schools made without a login (seeds, support) are not capped', (select count(*) from public.schools where slug like 'seeded-%') = 12);

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'security_baseline: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
