-- The kiosk runs on prepared codes and server time (ADR 0057).
-- kiosk_codes hands the screen this window's code and the next two, with the server's clock and the shift's
-- open, start and end, so the QR changes on the dot from local time even through a dropped network or a sleeping
-- tab, and the screen never trusts its own clock. rotate_kiosk_code gives the shift a new secret, which kills
-- every code shown so far (a shared screenshot included); tickets already scanned are rows and live on.

create or replace function public.kiosk_codes(p_shift_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_secret text; s public.shifts; v_opens integer;
  v_w bigint := floor(extract(epoch from now()) / 30);
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select sh.* into s from public.shifts sh
   where sh.id = p_shift_id and sh.school_id = (select public.current_school_id());
  if not found then raise exception 'shift_not_found'; end if;
  select ss.kiosk_secret, sc.checkin_opens_minutes into v_secret, v_opens
    from public.shift_secrets ss, public.schools sc
   where ss.shift_id = s.id and sc.id = s.school_id;
  if not found then raise exception 'shift_not_found'; end if;
  return jsonb_build_object(
    'server_now', now(),
    'window_seconds', 30,
    'opens_at', s.starts_at - make_interval(mins => v_opens),
    'starts_at', s.starts_at,
    'ends_at', s.ends_at,
    'codes', (select jsonb_agg(jsonb_build_object(
                'code', public._code_for(v_secret, w),
                'from', to_timestamp(w * 30),
                'until', to_timestamp((w + 1) * 30)) order by w)
                from generate_series(v_w, v_w + 2) w));
end $$;

create or replace function public.rotate_kiosk_code(p_shift_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.shift_secrets ss set kiosk_secret = encode(extensions.gen_random_bytes(16), 'hex')
    from public.shifts sh
   where sh.id = ss.shift_id and ss.shift_id = p_shift_id and sh.school_id = (select public.current_school_id());
  if not found then raise exception 'shift_not_found'; end if;
  return public.kiosk_codes(p_shift_id);
end $$;

revoke all on function public.kiosk_codes(uuid), public.rotate_kiosk_code(uuid) from public, anon, authenticated;
grant execute on function public.kiosk_codes(uuid), public.rotate_kiosk_code(uuid) to authenticated;
