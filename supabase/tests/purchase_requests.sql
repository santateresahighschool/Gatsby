-- Purchase requests backend test (migration 20270102110000). Self-asserting, builds its own schools, always rolls back:
--   psql "$DB_URL" -f supabase/tests/purchase_requests.sql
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
declare v_t uuid; v_o uuid;
begin
  insert into public.schools (slug, name, timezone)
  values ('purch-test-' || substr(md5(random()::text), 1, 10), 'Purchase Test School', 'America/Los_Angeles') returning id into v_t;
  perform pg_temp.put('T', v_t);
  insert into public.schools (slug, name, timezone)
  values ('purch-other-' || substr(md5(random()::text), 1, 10), 'Other School', 'America/Los_Angeles') returning id into v_o;
  perform pg_temp.put('O', v_o);
  perform pg_temp.mkp('adm', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('adm');
  perform pg_temp.mkp('oadm', v_o, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('oadm');
  perform pg_temp.mkp('mny', v_t, 'staff');
  perform pg_temp.mkp('stf', v_t, 'staff');
  perform pg_temp.mkp('s1', v_t, 'student');
  insert into public.access_grants (school_id, person_id, capability, scope_kind, granted_by)
  values (v_t, pg_temp.f('mny'), 'money', 'all', pg_temp.f('adm'));
end $$;

select pg_temp.eq('grant: the money capability is accepted', $q$select count(*)::text from public.access_grants where person_id = {mny} and capability = 'money'$q$, '1');

-- ===================================================================== request_purchase

select pg_temp.as_('adm');
select pg_temp.eq('request: an admin files a request',
  $q$select status || '/' || amount_cents || '/' || account from public.request_purchase('00000000-0000-4000-8000-000000000001', 'Rally banner', 12550, 'Spirit', 'Vinyl')$q$,
  'requested/12550/Spirit');
select pg_temp.back();
select pg_temp.as_('mny');
select pg_temp.eq('request: a money holder files a request',
  $q$select requested_by = {mny} from public.request_purchase('00000000-0000-4000-8000-000000000002', 'Dance DJ', 40000, 'Dances')$q$, 'true');
select pg_temp.eq('request: a replay with the same id returns the same row and adds none',
  $q$select (select count(*) from public.purchase_requests)::text || '/' || (r).id::text from (select public.request_purchase('00000000-0000-4000-8000-000000000002', 'Dance DJ', 40000, 'Dances') r) x$q$,
  '1/00000000-0000-4000-8000-000000000002');
select pg_temp.errs('request: bad_title when empty', $q$select public.request_purchase(gen_random_uuid(), '   ', 100, 'Spirit')$q$, 'bad_title');
select pg_temp.errs('request: bad_amount when zero', $q$select public.request_purchase(gen_random_uuid(), 'x', 0, 'Spirit')$q$, 'bad_amount');
select pg_temp.errs('request: bad_amount when negative', $q$select public.request_purchase(gen_random_uuid(), 'x', -5, 'Spirit')$q$, 'bad_amount');
select pg_temp.errs('request: bad_account when empty', $q$select public.request_purchase(gen_random_uuid(), 'x', 100, '')$q$, 'bad_account');
select pg_temp.errs('request: purchase_not_found when the id belongs to someone else',
  $q$select public.request_purchase('00000000-0000-4000-8000-000000000001', 'Rally banner', 12550, 'Spirit')$q$, 'purchase_not_found');
select pg_temp.back();
select pg_temp.as_('stf');
select pg_temp.errs('request: staff without a grant are not allowed', $q$select public.request_purchase(gen_random_uuid(), 'x', 100, 'Spirit')$q$, 'not_allowed');
select pg_temp.back();
select pg_temp.as_('s1');
select pg_temp.errs('request: a student is not allowed', $q$select public.request_purchase(gen_random_uuid(), 'x', 100, 'Spirit')$q$, 'not_allowed');
select pg_temp.eq('rls: a student sees no requests', $q$select count(*)::text from public.purchase_requests$q$, '0');
select pg_temp.back();

-- ===================================================================== who sees what

select pg_temp.as_('mny');
select pg_temp.eq('rls: a money holder sees only their own', $q$select count(*)::text from public.purchase_requests$q$, '1');
select pg_temp.back();
select pg_temp.as_('adm');
select pg_temp.eq('rls: an admin sees the whole school', $q$select count(*)::text from public.purchase_requests$q$, '2');
select pg_temp.back();
select pg_temp.as_('oadm');
select pg_temp.eq('rls: another school sees nothing', $q$select count(*)::text from public.purchase_requests$q$, '0');
select pg_temp.back();

-- ===================================================================== decide_purchase

select pg_temp.as_('mny');
select pg_temp.errs('decide: a money holder is not an admin', $q$select public.decide_purchase('00000000-0000-4000-8000-000000000001', true)$q$, 'not_an_admin');
select pg_temp.errs('reopen: a money holder is not an admin', $q$select public.reopen_purchase('00000000-0000-4000-8000-000000000001')$q$, 'not_an_admin');
select pg_temp.back();
select pg_temp.as_('oadm');
select pg_temp.errs('decide: another school cannot see the request', $q$select public.decide_purchase('00000000-0000-4000-8000-000000000001', true)$q$, 'purchase_not_found');
select pg_temp.back();
select pg_temp.as_('adm');
select pg_temp.errs('decide: purchase_not_found for an unknown id', $q$select public.decide_purchase(gen_random_uuid(), true)$q$, 'purchase_not_found');
select pg_temp.errs('decide: a denial needs a reason', $q$select public.decide_purchase('00000000-0000-4000-8000-000000000001', false, '  ')$q$, 'reason_required');
select pg_temp.eq('decide: a refused denial leaves the request waiting', $q$select status from public.purchase_requests where id = '00000000-0000-4000-8000-000000000001'$q$, 'requested');
select pg_temp.eq('decide: approve records who and when',
  $q$select status || '/' || (decided_by = {adm}) || '/' || (decided_at is not null) from public.decide_purchase('00000000-0000-4000-8000-000000000001', true)$q$, 'approved/true/true');
select pg_temp.eq('decide: approving again is a no-op', $q$select status from public.decide_purchase('00000000-0000-4000-8000-000000000001', true)$q$, 'approved');
select pg_temp.errs('decide: already_decided when deciding the other way', $q$select public.decide_purchase('00000000-0000-4000-8000-000000000001', false, 'changed my mind')$q$, 'already_decided');
select pg_temp.eq('decide: deny stores the reason',
  $q$select status || '/' || reason from public.decide_purchase('00000000-0000-4000-8000-000000000002', false, 'Over budget')$q$, 'denied/Over budget');

-- ===================================================================== reopen_purchase

select pg_temp.eq('reopen: a decided request goes back to waiting',
  $q$select status || '/' || (decided_by is null) || '/' || (decided_at is null) || '/' || (reason is null) from public.reopen_purchase('00000000-0000-4000-8000-000000000002')$q$,
  'requested/true/true/true');
select pg_temp.eq('reopen: reopening a waiting request is a no-op', $q$select status from public.reopen_purchase('00000000-0000-4000-8000-000000000002')$q$, 'requested');
select pg_temp.eq('reopen: after undo the request can be decided again', $q$select status from public.decide_purchase('00000000-0000-4000-8000-000000000002', true)$q$, 'approved');
select pg_temp.errs('reopen: purchase_not_found for an unknown id', $q$select public.reopen_purchase(gen_random_uuid())$q$, 'purchase_not_found');
select pg_temp.back();
update public.purchase_requests set status = 'withdrawn', decided_by = null, decided_at = null, reason = null
 where id = '00000000-0000-4000-8000-000000000002';
select pg_temp.as_('adm');
select pg_temp.errs('reopen: not_reopenable for a withdrawn request', $q$select public.reopen_purchase('00000000-0000-4000-8000-000000000002')$q$, 'not_reopenable');

-- ===================================================================== the ledger is closed to direct writes

select pg_temp.errs('ledger: an admin cannot edit a row directly', $q$update public.purchase_requests set amount_cents = 1$q$, 'permission denied for table purchase_requests');
select pg_temp.errs('ledger: an admin cannot delete a row directly', $q$delete from public.purchase_requests$q$, 'permission denied for table purchase_requests');
select pg_temp.errs('ledger: an admin cannot insert a row directly',
  $q$insert into public.purchase_requests (school_id, requested_by, title, amount_cents, account) values ({T}, {adm}, 'x', 100, 'Spirit')$q$, 'permission denied for table purchase_requests');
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
  if v_fail > 0 then raise exception 'purchase_requests: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
