-- Closes two gaps left by 20261231130000_kiosk_door_pin (PR #59).
-- 1. The old door_* RPCs (roster, search, check-in, walk-in, give-spot) stayed callable by any signed-in teacher or
--    officer with no PIN, so a student at a teacher's kiosk could use them from devtools. Nothing in the app calls
--    them any more: the kiosk screen goes through door_scan, door_sync and the PIN-checked door_type_name and
--    door_check_in_name, which reach door_check_in as the function owner. They are revoked from every API role.
-- 2. A kiosk_code ticket on a shift with no room was never flagged off_network, because only a room could ask for
--    the check. A shift with no room now falls back to the school's network list.

revoke all on function public.door_roster(uuid), public.door_search(uuid, text), public.door_check_in(uuid, uuid),
  public.door_add_walk_in(uuid, uuid), public.door_give_spot(uuid, uuid) from public, anon, authenticated;

-- Service: a signed-in person redeems a ticket. The server action vouches for auth_uid and the ip; it never
-- chooses a time. Returns {ok: true, status: in|out|chained|just_in|already_out, ...} or {ok: false, error}.
create or replace function public.scan(p_auth_uid uuid, p_ticket_id uuid, p_device_cookie text default null,
  p_force_out boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people; t public.scan_tickets; r public.rooms; v_res jsonb; v_reasons text[] := '{}';
  v_at timestamptz;
begin
  select * into v_p from public.people where auth_user_id = p_auth_uid and status = 'active';
  if not found then return public._err('not_allowed'); end if;
  select * into t from public.scan_tickets where id = p_ticket_id for update;
  if not found then return public._err('bad_code'); end if;
  if t.school_id <> v_p.school_id then return public._err('not_allowed'); end if;

  if t.redeemed_by is not null then
    if t.redeemed_by <> v_p.id then return public._err('ticket_used'); end if;
    -- A reload shows the same result. "Leaving now" is the one replay that acts, and only on an open session.
    if not coalesce(p_force_out, false) or not exists (
         select 1 from public.sessions where id = (t.result ->> 'session_id')::uuid and checked_out_at is null) then
      return t.result || jsonb_build_object('replay', true);
    end if;
    v_at := now();
  else
    if (select count(*) from public.scan_attempts where kind = 'redeem' and person_id = v_p.id and not ok
          and at > now() - interval '10 minutes') >= 10 then
      return public._err('rate_limited');
    end if;
    if t.expires_at < now() then
      insert into public.scan_attempts (kind, ip, device_cookie, person_id, ok, error)
      values ('redeem', t.ip, p_device_cookie, v_p.id, false, 'ticket_expired');
      return public._err('ticket_expired');
    end if;
    v_at := t.scanned_at;
    if now() - t.scanned_at > interval '5 minutes' then v_reasons := v_reasons || array['late_ticket']; end if;
    if t.method in ('poster_code', 'kiosk_code') then
      select * into r from public.rooms where id = t.room_id;
      -- A shift with no room has no hint of its own, so it is checked against the school's network list too.
      if (r.id is null or r.network_hint) and exists (select 1 from public.schools s where s.id = t.school_id and cardinality(s.network_cidrs) > 0)
         and not public._ip_on_network(t.school_id, t.ip) then
        v_reasons := v_reasons || array['off_network'];
      end if;
    end if;
  end if;

  begin
    v_res := public._scan_core(v_p, t.room_id, t.shift_id, v_at, t.method, p_device_cookie, t.id,
                               coalesce(p_force_out, false), v_reasons);
  exception when others then
    if sqlerrm = 'device_in_use' then v_res := public._err('device_in_use');
    else raise;
    end if;
  end;

  if (v_res ->> 'ok')::boolean then
    update public.scan_tickets set redeemed_at = coalesce(redeemed_at, now()), redeemed_by = v_p.id, result = v_res
     where id = t.id;
    insert into public.scan_attempts (kind, ip, device_cookie, person_id, ok) values ('redeem', t.ip, p_device_cookie, v_p.id, true);
  else
    insert into public.scan_attempts (kind, ip, device_cookie, person_id, ok, error)
    values ('redeem', t.ip, p_device_cookie, v_p.id, false, v_res ->> 'error');
  end if;
  return v_res;
end $$;

