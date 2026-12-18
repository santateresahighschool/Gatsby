-- Review fixes for the teacher-run kiosk (PR #59).
-- 1. The typed-name fallback on a teacher's signed-in kiosk screen asks for the school's kiosk PIN, so a student
--    at the screen cannot check in someone else, and it searches by name instead of shipping the roster.
-- 2. A kiosk_code ticket redeemed off the school network is flagged off_network, the same as a poster code.

-- Null when p_pin is the school's kiosk PIN, else the error code. Five wrong PINs in five minutes lock the
-- caller out for the rest of that window. A wrong PIN is recorded and returned, never raised, so it sticks.
create or replace function public._door_pin(p_person uuid, p_school uuid, p_pin text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_hash text;
begin
  -- One guess at a time per person, so a burst cannot all read a count under five.
  perform pg_advisory_xact_lock(hashtextextended('door_pin:' || p_person::text, 0));
  select pin_hash into v_hash from public.kiosk_secrets where school_id = p_school;
  if v_hash is null then return 'no_pin'; end if;
  if (select count(*) from public.scan_attempts where kind = 'pin' and person_id = p_person and not ok
        and at > now() - interval '5 minutes') >= 5 then
    return 'locked';
  end if;
  if p_pin is not null and extensions.crypt(p_pin, v_hash) = v_hash then return null; end if;
  insert into public.scan_attempts (kind, person_id, ok, error) values ('pin', p_person, false, 'bad_pin');
  return 'bad_pin';
end $$;

-- Door: names on this shift still to check in that match the query, behind the kiosk PIN. Two letters at
-- least, five rows at most, "First L." only. An empty query only checks the PIN, which is the unlock step.
create or replace function public.door_type_name(p_shift_id uuid, p_pin text, p_query text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_a public.people; v_err text; v_q text := btrim(coalesce(p_query, '')); v_rows jsonb;
begin
  v_a := public._door_actor(p_shift_id);
  v_err := public._door_pin(v_a.id, v_a.school_id, p_pin);
  if v_err is not null then return public._err(v_err); end if;
  if length(v_q) < 2 then return jsonb_build_object('ok', true, 'results', '[]'::jsonb); end if;
  v_q := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');
  select coalesce(jsonb_agg(jsonb_build_object('person_id', x.id, 'display_name', x.display_name) order by x.full_name), '[]')
    into v_rows
    from (select p.id, p.full_name, public._display_name(p.full_name) as display_name
            from public.signups g join public.people p on p.id = g.person_id
           where g.shift_id = p_shift_id and g.state = 'active' and g.slot = 'confirmed'
             and p.status = 'active' and p.full_name ilike '%' || v_q || '%'
             and not exists (select 1 from public.sessions se where se.signup_id = g.id)
           order by p.full_name limit 5) x;
  return jsonb_build_object('ok', true, 'results', v_rows);
end $$;

-- Door: check in a typed name, behind the kiosk PIN. door_check_in's own codes come back as { ok: false }.
create or replace function public.door_check_in_name(p_shift_id uuid, p_pin text, p_person_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_a public.people; v_err text;
begin
  v_a := public._door_actor(p_shift_id);
  v_err := public._door_pin(v_a.id, v_a.school_id, p_pin);
  if v_err is not null then return public._err(v_err); end if;
  begin
    perform public.door_check_in(p_shift_id, p_person_id);
  exception when raise_exception then
    return public._err(sqlerrm);
  end;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._door_pin(uuid, uuid, text), public.door_type_name(uuid, text, text),
  public.door_check_in_name(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.door_type_name(uuid, text, text), public.door_check_in_name(uuid, text, uuid)
  to authenticated;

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
      if r.network_hint and exists (select 1 from public.schools s where s.id = t.school_id and cardinality(s.network_cidrs) > 0)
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

