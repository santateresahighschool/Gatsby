-- Pause and resume check-in for a shift's kiosk. Pausing gives the shift a new secret, so every code shown or screenshotted
-- so far stops working, and the screen gets no codes until the teacher resumes; tickets already scanned are rows and live on.
-- The secret table stays closed to the app, so "paused" rides out only through kiosk_codes, which the screen already polls.

alter table public.shift_secrets add column if not exists kiosk_paused_at timestamptz;

create or replace function public.kiosk_codes(p_shift_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_secret text; v_paused timestamptz; s public.shifts; v_opens integer;
  v_w bigint := floor(extract(epoch from now()) / 30);
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select sh.* into s from public.shifts sh
   where sh.id = p_shift_id and sh.school_id = (select public.current_school_id());
  if not found then raise exception 'shift_not_found'; end if;
  select ss.kiosk_secret, ss.kiosk_paused_at, sc.checkin_opens_minutes into v_secret, v_paused, v_opens
    from public.shift_secrets ss, public.schools sc
   where ss.shift_id = s.id and sc.id = s.school_id;
  if not found then raise exception 'shift_not_found'; end if;
  return jsonb_build_object(
    'server_now', now(),
    'window_seconds', 30,
    'opens_at', s.starts_at - make_interval(mins => v_opens),
    'starts_at', s.starts_at,
    'ends_at', s.ends_at,
    'paused', v_paused is not null,
    'codes', case when v_paused is not null then '[]'::jsonb else
              (select jsonb_agg(jsonb_build_object(
                'code', public._code_for(v_secret, w),
                'from', to_timestamp(w * 30),
                'until', to_timestamp((w + 1) * 30)) order by w)
                from generate_series(v_w, v_w + 2) w) end);
end $$;

create or replace function public.set_kiosk_paused(p_shift_id uuid, p_paused boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.shift_secrets ss
     set kiosk_paused_at = case when p_paused then coalesce(ss.kiosk_paused_at, now()) else null end,
         kiosk_secret = case when p_paused and ss.kiosk_paused_at is null
                             then encode(extensions.gen_random_bytes(16), 'hex') else ss.kiosk_secret end
    from public.shifts sh
   where sh.id = ss.shift_id and ss.shift_id = p_shift_id and sh.school_id = (select public.current_school_id());
  if not found then raise exception 'shift_not_found'; end if;
  return public.kiosk_codes(p_shift_id);
end $$;

revoke all on function public.set_kiosk_paused(uuid, boolean) from public, anon, authenticated;
grant execute on function public.set_kiosk_paused(uuid, boolean) to authenticated;
