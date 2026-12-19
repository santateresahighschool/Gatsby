-- Security baseline (ADR 0061): close the grants the audit found open and cap school creation per email domain.
-- Codes: domain_busy (create_school, from the trigger below).

-- 20261218100400_rls_grants_cron's `alter default privileges in schema public revoke ... from public` cannot remove
-- PUBLIC's global EXECUTE default, so a function created since without its own revoke is callable by anon. The global
-- default stays (test helpers and invoker-side helpers rely on it); supabase/tests/security_baseline.sql instead fails
-- CI when any SECURITY DEFINER function is left open to PUBLIC. These are the ones that were.

-- The access_grants writers check is_admin() and refuse anon anyway; they are for signed-in admins only.
revoke all on function public.grant_access(uuid, text[], text, text, uuid, timestamptz, text) from public, anon, authenticated;
grant execute on function public.grant_access(uuid, text[], text, text, uuid, timestamptz, text) to authenticated;
revoke all on function public.revoke_access(uuid[]) from public, anon, authenticated;
grant execute on function public.revoke_access(uuid[]) to authenticated;
revoke all on function public.restore_access(uuid[]) from public, anon, authenticated;
grant execute on function public.restore_access(uuid[]) to authenticated;
revoke all on function public.set_admin(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.set_admin(uuid, boolean, text) to authenticated;

-- The pure helpers stay callable by anon and authenticated, because policies and the slug check constraint evaluate
-- them as the querying role; they return false or a shape check and carry no data. Named here so the grant is explicit.
revoke all on function public.is_admin(), public.is_console(), public.can(text, uuid), public.can_person(text, uuid),
  public.my_events(text) from public;
grant execute on function public.is_admin(), public.is_console(), public.can(text, uuid), public.can_person(text, uuid),
  public.my_events(text) to anon, authenticated, service_role;

-- The nightly sweep checks no caller; only cron (as postgres) and the service role run it.
revoke all on function public.log_expired_access() from public, anon, authenticated;
grant execute on function public.log_expired_access() to service_role;

-- sign_in_check trusts the ip hash it is given, so a direct PostgREST caller could pick a fresh hash per call and
-- skip the per-address cap. Only the server, which hashes the real address, may call it now.
revoke all on function public.sign_in_check(text, text) from public, anon, authenticated;
grant execute on function public.sign_in_check(text, text) to service_role;

-- One owned domain can mint any number of logins, each allowed three schools. Ten new schools per staff domain per
-- day covers a district opening its campuses and stops a script from filling the slug space. create_school passes one
-- domain, so locking the first one serializes every creator the count can see.
create or replace function public._school_domain_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is null or coalesce(cardinality(new.staff_domains), 0) = 0 then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('school_domain_cap:' || new.staff_domains[1], 0));
  if (select count(*) from public.schools s
       where s.created_by is not null and s.staff_domains && new.staff_domains
         and s.created_at > now() - interval '1 day') >= 10 then
    raise exception 'domain_busy';
  end if;
  return new;
end $$;
revoke all on function public._school_domain_cap() from public, anon, authenticated;

drop trigger if exists schools_domain_cap on public.schools;
create trigger schools_domain_cap before insert on public.schools
  for each row execute function public._school_domain_cap();
