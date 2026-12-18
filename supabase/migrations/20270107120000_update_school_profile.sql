-- School profile in Settings (ADR 0054): an admin renames the school and changes its time zone. Domains are not
-- part of it; they stay operator-only under the domain lock (ADR 0039). Returns the old name and time zone, so the
-- undo is the same call with those values.
-- Codes: not_an_admin, bad_name, bad_timezone.
create or replace function public.update_school_profile(p_name text, p_timezone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_old jsonb;
begin
  if not (select public.is_admin()) then raise exception 'not_an_admin'; end if;
  if v_name = '' or length(v_name) > 80 then raise exception 'bad_name'; end if;
  if p_timezone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'bad_timezone';
  end if;

  select jsonb_build_object('name', name, 'timezone', timezone) into v_old
    from public.schools where id = (select public.current_school_id()) for update;
  update public.schools set name = v_name, timezone = p_timezone where id = (select public.current_school_id());
  return v_old;
end $$;

revoke all on function public.update_school_profile(text, text) from public, anon, authenticated;
grant execute on function public.update_school_profile(text, text) to authenticated;
