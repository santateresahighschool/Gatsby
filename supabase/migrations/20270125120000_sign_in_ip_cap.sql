-- Sign-in precheck with a per-network cap a school can live under (ADR 0086). Everything else is as create_school left it.
-- A school's wifi shows every student as one address, and every typo, send and resend counts as a check, so 200 an hour
-- locked out the whole building during one announcement. 2000 still stops one address from walking a roster; the
-- 5 codes an hour per email, Turnstile, and Supabase's own limits are unchanged.
-- Codes: throttled (unchanged).

create or replace function public.sign_in_check(p_email text, p_ip_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(trailing '.' from trim(coalesce(p_email, ''))));
  v_domain text;
  v_count integer;
  v_oldest timestamptz;
begin
  delete from public.sign_in_attempts where at < now() - interval '1 day';

  select count(*), min(at) into v_count, v_oldest from public.sign_in_attempts
   where ip_hash = p_ip_hash and kind = 'check' and at > now() - interval '1 hour';
  if v_count >= 2000 then
    return jsonb_build_object('status', 'throttled', 'retry_at', v_oldest + interval '1 hour');
  end if;
  insert into public.sign_in_attempts (email, ip_hash, kind) values (v_email, p_ip_hash, 'check');

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s.]+$' then
    return jsonb_build_object('status', 'domain_not_allowed');
  end if;

  v_domain := split_part(v_email, '@', 2);
  if not exists (select 1 from public.people where email = v_email and status <> 'disabled') then
    if exists (select 1 from public.people where email = v_email) then
      return jsonb_build_object('status', 'disabled');
    end if;
    if public.is_webmail_domain(v_domain) then
      return jsonb_build_object('status', 'domain_not_allowed');
    end if;
  end if;

  select count(*), min(at) into v_count, v_oldest from public.sign_in_attempts
   where email = v_email and kind = 'send' and at > now() - interval '1 hour';
  if v_count >= 5 then
    return jsonb_build_object('status', 'throttled', 'retry_at', v_oldest + interval '1 hour');
  end if;
  insert into public.sign_in_attempts (email, ip_hash, kind) values (v_email, p_ip_hash, 'send');
  return jsonb_build_object('status', 'ok');
end $$;

revoke all on function public.sign_in_check(text, text) from public, anon, authenticated;
grant execute on function public.sign_in_check(text, text) to service_role;
