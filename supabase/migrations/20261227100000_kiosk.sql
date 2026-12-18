-- Kiosk, scan and pass (ADR 0023). Room-bound paired iPads, scan tickets, a toggle that checks people in and
-- out, an honest auto-close, a phone-computed pass for the door, and the leave-time answer.
--
-- Conventions: functions the browser may call (teacher and person actions) raise stable error codes like the
-- rest of the schema. Functions only the server may call (service role) return jsonb and never raise for an
-- expected problem, because a raise would roll back the failed-attempt counters that rate limits depend on:
--   success {"ok": true, ...}    problem {"ok": false, "error": "<code>", ...}
-- Every rule lives here (ADR 0004). The server action only vouches for who the person is and the IP.

-- Roles are student and staff (ADR 0021, 20261221040000_access_grants); both scan and work the door alike.

-- ===================================================================== rooms

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  aliases text[] not null default '{}',
  network_hint boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, school_id)
);
create unique index if not exists rooms_name_live on public.rooms (school_id, lower(btrim(name))) where archived_at is null;

alter table public.shifts add column if not exists room_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'shifts_room_fk') then
    alter table public.shifts add constraint shifts_room_fk
      foreign key (room_id, school_id) references public.rooms (id, school_id);
  end if;
end $$;
create index if not exists shifts_room on public.shifts (room_id) where room_id is not null;

-- The room a shift belongs to: the explicit room_id, else the room whose name or alias is the event's free-text
-- location. The fallback means old shifts and the create-shift form need no migration.
create or replace function public._room_of_shift(p_shift_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(s.room_id, (
    select r.id from public.rooms r
     where r.school_id = s.school_id and r.archived_at is null and lower(btrim(e.location)) <> ''
       and lower(btrim(e.location)) = any (
         array[lower(btrim(r.name))] || coalesce((select array_agg(lower(btrim(a))) from unnest(r.aliases) a), '{}'))
     order by r.created_at limit 1))
    from public.shifts s join public.events e on e.id = s.event_id
   where s.id = p_shift_id
$$;

create table if not exists public.room_posters (
  room_id uuid not null references public.rooms (id) on delete cascade,
  term_id uuid not null references public.terms (id) on delete cascade,
  code text not null unique check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$'),
  created_at timestamptz not null default now(),
  primary key (room_id, term_id)
);

-- ===================================================================== school settings

alter table public.schools add column if not exists network_cidrs cidr[] not null default '{}';

-- The kiosk menu PIN lives apart from schools, whose table-level select is open to every signed-in person.
create table if not exists public.kiosk_secrets (
  school_id uuid primary key references public.schools (id) on delete cascade,
  pin_hash text
);

-- ===================================================================== devices, pairings, tickets

create table if not exists public.kiosk_devices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  room_id uuid not null references public.rooms (id),
  name text not null check (length(btrim(name)) > 0),
  token_hash bytea not null unique,
  secret text not null default encode(extensions.gen_random_bytes(16), 'hex'),
  paired_by uuid references public.people (id),
  paired_at timestamptz not null default now(),
  last_seen_at timestamptz,
  last_ip inet,
  revoked_at timestamptz,
  pin_fails smallint not null default 0,
  pin_locked_until timestamptz,
  unlock_hash bytea,
  unlocked_until timestamptz
);
create index if not exists kiosk_devices_room on public.kiosk_devices (room_id) where revoked_at is null;

create table if not exists public.kiosk_pairings (
  code char(6) primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  room_id uuid not null references public.rooms (id),
  name text not null,
  created_by uuid references public.people (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  used_at timestamptz
);

create table if not exists public.scan_tickets (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  device_id uuid references public.kiosk_devices (id) on delete set null,
  shift_id uuid references public.shifts (id) on delete cascade,
  room_id uuid references public.rooms (id) on delete set null,
  method text not null check (method in ('device_code', 'kiosk_code', 'poster_code')),
  scanned_at timestamptz not null default now(),
  ip inet,
  ua text,
  device_cookie text,
  expires_at timestamptz not null default now() + interval '10 minutes',
  redeemed_at timestamptz,
  redeemed_by uuid references public.people (id),
  result jsonb
);
create index if not exists scan_tickets_scanned on public.scan_tickets (scanned_at);

-- Every attempt that rate limits count: kind ticket (a code typed or scanned), redeem (a person's scan),
-- pair (a pairing code) and pin (a kiosk menu PIN).
create table if not exists public.scan_attempts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('ticket', 'redeem', 'pair', 'pin')),
  ip inet,
  device_cookie text,
  person_id uuid,
  ok boolean not null,
  error text,
  at timestamptz not null default now()
);
create index if not exists scan_attempts_ip on public.scan_attempts (kind, ip, at);
create index if not exists scan_attempts_cookie on public.scan_attempts (kind, device_cookie, at);
create index if not exists scan_attempts_person on public.scan_attempts (kind, person_id, at);

create table if not exists public.pass_seeds (
  person_id uuid primary key references public.people (id) on delete cascade,
  seed text not null default encode(extensions.gen_random_bytes(16), 'hex')
);

-- One row per door scan item id, so a replayed offline queue changes nothing.
create table if not exists public.door_scans (
  item_id uuid primary key,
  shift_id uuid not null references public.shifts (id) on delete cascade,
  actor_id uuid not null references public.people (id),
  result jsonb not null,
  created_at timestamptz not null default now()
);

-- ===================================================================== sessions

alter table public.sessions
  add column if not exists claimed_out_at timestamptz,
  add column if not exists scan_ticket_id uuid references public.scan_tickets (id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();
create index if not exists sessions_shift_updated on public.sessions (shift_id, updated_at);

alter table public.sessions drop constraint if exists sessions_method_check;
alter table public.sessions add constraint sessions_method_check
  check (method in ('kiosk_code', 'poster_code', 'kiosk', 'teacher', 'officer', 'device_code', 'pass'));

create or replace function public.sessions_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists sessions_touch on public.sessions;
create trigger sessions_touch before update on public.sessions
  for each row execute function public.sessions_touch();

-- Door log gains check-out.
alter table public.officer_actions drop constraint if exists officer_actions_action_check;
alter table public.officer_actions add constraint officer_actions_action_check
  check (action in ('check_in', 'check_out', 'walk_in', 'give_spot'));

-- ===================================================================== rls and grants

alter table public.rooms enable row level security;
alter table public.room_posters enable row level security;
alter table public.kiosk_secrets enable row level security;
alter table public.kiosk_devices enable row level security;
alter table public.kiosk_pairings enable row level security;
alter table public.scan_tickets enable row level security;
alter table public.scan_attempts enable row level security;
alter table public.pass_seeds enable row level security;
alter table public.door_scans enable row level security;

revoke all on public.rooms, public.room_posters, public.kiosk_secrets, public.kiosk_devices,
  public.kiosk_pairings, public.scan_tickets, public.scan_attempts, public.pass_seeds, public.door_scans
  from public, anon, authenticated;

-- Rooms: teachers read and write their school's rooms; nobody else reads them.
grant select on public.rooms to authenticated;
grant insert (school_id, name, aliases, network_hint), update (name, aliases, network_hint, archived_at)
  on public.rooms to authenticated;
drop policy if exists rooms_read on public.rooms;
create policy rooms_read on public.rooms for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());
drop policy if exists rooms_insert on public.rooms;
create policy rooms_insert on public.rooms for insert to authenticated
  with check (public.is_teacher() and school_id = public.current_school_id());
drop policy if exists rooms_update on public.rooms;
create policy rooms_update on public.rooms for update to authenticated
  using (public.is_teacher() and school_id = public.current_school_id())
  with check (school_id = public.current_school_id());

-- Devices: teachers see everything except the secret, the token hash and the unlock state.
grant select (id, school_id, room_id, name, paired_by, paired_at, last_seen_at, last_ip, revoked_at)
  on public.kiosk_devices to authenticated;
drop policy if exists kiosk_devices_read on public.kiosk_devices;
create policy kiosk_devices_read on public.kiosk_devices for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());

-- A shift's room and the school's network ranges are teacher-editable.
grant select (room_id), insert (room_id), update (room_id) on public.shifts to authenticated;
grant update (network_cidrs) on public.schools to authenticated;

-- Live roll call listens to sessions through Realtime (RLS sessions_read still decides who hears what).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sessions') then
    alter publication supabase_realtime add table public.sessions;
  end if;
end $$;

-- ===================================================================== small helpers

-- "Maya Rodriguez" becomes "Maya R.": the only form of a name a public screen ever shows.
create or replace function public._display_name(p_name text) returns text
language sql immutable set search_path = '' as $$
  select case
    when n = '' then ''
    when position(' ' in n) = 0 then n
    else split_part(n, ' ', 1) || ' ' || upper(left(regexp_replace(n, '^.*\s', ''), 1)) || '.'
  end
  from (select btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')) as n) x
$$;

create or replace function public._room_name(p_shift_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select r.name from public.rooms r where r.id = public._room_of_shift(s.id)),
                  nullif(btrim(e.location), ''))
    from public.shifts s join public.events e on e.id = s.event_id where s.id = p_shift_id
$$;

create or replace function public._shift_json(p_shift_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'title', e.title, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
                            'room', public._room_name(s.id), 'drop_in', e.drop_in)
    from public.shifts s join public.events e on e.id = s.event_id where s.id = p_shift_id
$$;

create or replace function public._err(p_code text, p_extra jsonb default '{}') returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'error', p_code) || coalesce(p_extra, '{}')
$$;

create or replace function public._ip_on_network(p_school uuid, p_ip inet) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_ip is not null and exists (
    select 1 from public.schools s, unnest(s.network_cidrs) c where s.id = p_school and p_ip <<= c)
$$;

create or replace function public._token_hash(p_token text) returns bytea
language sql immutable set search_path = '' as $$
  select extensions.digest(coalesce(p_token, ''), 'sha256')
$$;

create or replace function public._random_token(p_bytes integer) returns text
language sql volatile set search_path = '' as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(p_bytes), 'base64'), '='), '+/', '-_')
$$;

create or replace function public._device_by_token(p_token text) returns public.kiosk_devices
language sql stable security definer set search_path = '' as $$
  select d.* from public.kiosk_devices d where d.token_hash = public._token_hash(p_token)
$$;

-- Shifts of a school that a scan at p_at may check into, latest start first. Scope is a room, or one shift
-- (the teacher laptop's shift code). The window opens checkin_opens_minutes early and closes at the end.
create or replace function public._live_shifts(p_school uuid, p_room uuid, p_shift uuid, p_at timestamptz)
returns setof public.shifts
language sql stable security definer set search_path = '' as $$
  select s.* from public.shifts s
    join public.events e on e.id = s.event_id
    join public.schools sc on sc.id = s.school_id
   where s.school_id = p_school and e.archived_at is null and s.qr_enabled
     and s.starts_at > p_at - interval '2 days'
     and p_at >= s.starts_at - make_interval(mins => sc.checkin_opens_minutes) and p_at <= s.ends_at
     and (case when p_shift is not null then s.id = p_shift else public._room_of_shift(s.id) = p_room end)
   order by s.starts_at desc
$$;

create or replace function public._term_hours(p_person uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(h.hours) filter (where h.voided_at is null and h.effective_at <= now()), 0)::numeric(8,2)
    from public.people p
    left join public.hours_entries h on h.person_id = p.id and h.term_id = public.term_for(p.school_id)
   where p.id = p_person
$$;

-- ===================================================================== close_stale_sessions (the credit bug)

-- A forgotten check-out used to be closed at the shift's end, which paid a full shift to someone who walked
-- out after ten minutes. It is now closed at the check-in instant: zero minutes, flagged auto_closed, and the
-- person can say when they left (answer_leave_time) for a teacher to accept. It waits out the same grace
-- check_out allows, so a late scan out right after the end still works.
create or replace function public.close_stale_sessions() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  update public.sessions se set checked_out_at = se.checked_in_at, auto_closed = true
    from public.shifts s join public.schools sc on sc.id = s.school_id
   where s.id = se.shift_id and se.checked_out_at is null
     and s.ends_at + make_interval(mins => sc.checkin_opens_minutes) < now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ===================================================================== door actor

-- Who is at the door: an active person holding the door capability (ADR 0021), on a shift of their school
-- that is not archived and is today.
create or replace function public._door_actor(p_shift_id uuid) returns public.people
language plpgsql stable security definer set search_path = '' as $$
declare v_p public.people; s public.shifts; sc public.schools;
begin
  select * into v_p from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found or not public.can('door') then raise exception 'not_an_officer'; end if;
  select s2.* into s from public.shifts s2 join public.events e on e.id = s2.event_id
   where s2.id = p_shift_id and s2.school_id = v_p.school_id and e.archived_at is null;
  if not found then raise exception 'shift_not_found'; end if;
  if not public.can('door', s.event_id) then raise exception 'not_an_officer'; end if;
  select * into sc from public.schools where id = s.school_id;
  if (s.starts_at at time zone sc.timezone)::date <> (now() at time zone sc.timezone)::date then
    raise exception 'shift_not_today';
  end if;
  return v_p;
end $$;

-- Same people, but the shift may be today or have ended within 12 hours, so an offline queue synced after
-- midnight still lands.
create or replace function public._door_actor_late(p_shift_id uuid) returns public.people
language plpgsql stable security definer set search_path = '' as $$
declare v_p public.people; s public.shifts; sc public.schools;
begin
  select * into v_p from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found or not public.can('door') then raise exception 'not_an_officer'; end if;
  select s2.* into s from public.shifts s2 join public.events e on e.id = s2.event_id
   where s2.id = p_shift_id and s2.school_id = v_p.school_id and e.archived_at is null;
  if not found then raise exception 'shift_not_found'; end if;
  if not public.can('door', s.event_id) then raise exception 'not_an_officer'; end if;
  select * into sc from public.schools where id = s.school_id;
  if (s.starts_at at time zone sc.timezone)::date <> (now() at time zone sc.timezone)::date
     and s.ends_at < now() - interval '12 hours' then
    raise exception 'shift_not_today';
  end if;
  return v_p;
end $$;

-- ===================================================================== the toggle

-- The one place a check-in or check-out is decided. Callers: scan (a phone), door_scan (an officer's pass
-- scan) and kiosk_check_in_name (a typed name). Scope is a room (p_room) or one shift (p_shift). p_at is the
-- moment of the scan, never "now" unless the caller means it.
--   open session in scope, younger than 3 minutes   -> just_in (a phone often fires the URL twice)
--   open session, plus a signup for the next shift  -> chained (out of A and into B at one instant)
--   open session otherwise                          -> out
--   no open session, signed up                      -> in
--   no open session, drop-in event                  -> in, creating the signup
--   session already closed                          -> already_out
-- Anything else is an error code (see ADR 0023).
create or replace function public._scan_core(
  p_person public.people, p_room uuid, p_shift uuid, p_at timestamptz, p_method text,
  p_device_id text, p_ticket uuid, p_force boolean, p_reasons text[]
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  sc public.schools;
  v_open public.sessions; v_row public.sessions; v_closed public.sessions;
  s public.shifts; g public.signups; ev public.events;
  v_target_id uuid; v_other uuid; v_id uuid;
  v_waitlisted boolean := false; v_live boolean := false;
  v_reasons text[] := coalesce(p_reasons, '{}');
  v_out_at timestamptz; v_next timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended('scan:' || p_person.id::text, 0));
  select * into sc from public.schools where id = p_person.school_id;

  select se.* into v_open from public.sessions se
   where se.person_id = p_person.id and se.checked_out_at is null
     and (case when p_shift is not null then se.shift_id = p_shift
               else public._room_of_shift(se.shift_id) = p_room end)
   order by se.checked_in_at desc limit 1;

  if found then
    -- A scan that races ahead of the person's own earlier scan never moves time backwards.
    if p_at - v_open.checked_in_at < interval '3 minutes' and not p_force then
      return public._scan_result('just_in', p_person, v_open);
    end if;
    v_out_at := greatest(p_at, v_open.checked_in_at);

    if not p_force and p_shift is null then
      select s2.id into v_target_id
        from public.shifts s2
        join public.events e2 on e2.id = s2.event_id
        join public.signups g2 on g2.shift_id = s2.id and g2.person_id = p_person.id
                              and g2.state = 'active' and g2.slot = 'confirmed'
       where s2.id <> v_open.shift_id and e2.archived_at is null and s2.qr_enabled
         and public._room_of_shift(s2.id) = p_room
         and p_at >= s2.starts_at - make_interval(mins => sc.checkin_opens_minutes) and p_at <= s2.ends_at
         and not exists (select 1 from public.sessions x where x.signup_id = g2.id)
       order by s2.starts_at limit 1;
      if found then
        update public.sessions set checked_out_at = v_out_at,
               attention_reasons = (select coalesce(array_agg(distinct r), '{}') from unnest(
                 attention_reasons || (select coalesce(array_agg(x), '{}') from unnest(v_reasons) x
                                        where x = 'late_ticket')) r),
               attention_cleared_at = case when 'late_ticket' = any (v_reasons) then null else attention_cleared_at end
         where id = v_open.id returning * into v_closed;
        select g2.id into v_id from public.signups g2
         where g2.shift_id = v_target_id and g2.person_id = p_person.id and g2.state = 'active';
        begin
          insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method, device_id,
                                       scan_ticket_id, attention_reasons)
          values (v_id, v_target_id, p_person.id, p_at, p_method, p_device_id, p_ticket,
                  (select array_agg(distinct r) from unnest(v_reasons || array['chained']) r))
          returning * into v_row;
        exception when unique_violation then
          raise exception 'device_in_use';
        end;
        return public._scan_result('chained', p_person, v_row, v_closed.shift_id);
      end if;
    end if;

    update public.sessions set checked_out_at = v_out_at,
           attention_reasons = (select coalesce(array_agg(distinct r), '{}') from unnest(
             attention_reasons || (select coalesce(array_agg(x), '{}') from unnest(v_reasons) x
                                    where x = 'late_ticket')) r),
           attention_cleared_at = case when 'late_ticket' = any (v_reasons) then null else attention_cleared_at end
     where id = v_open.id returning * into v_row;
    return public._scan_result('out', p_person, v_row);
  end if;

  -- No open session: look at the shifts live at p_at in scope, latest start first.
  for s in select * from public._live_shifts(p_person.school_id, p_room, p_shift, p_at) loop
    v_live := true;
    select * into g from public.signups where shift_id = s.id and person_id = p_person.id and state = 'active';
    if found then
      if g.slot = 'waitlist' then
        v_waitlisted := true;
      else
        select * into v_closed from public.sessions where signup_id = g.id;
        if not found then
          v_target_id := s.id;
          exit;
        end if;
      end if;
    end if;
  end loop;

  if v_target_id is null and v_closed.id is not null then
    return public._scan_result('already_out', p_person, v_closed);
  end if;
  if v_target_id is null and v_waitlisted then
    return public._err('waitlisted');
  end if;

  if v_target_id is null then
    -- Not signed up to anything live here: a drop-in event lets the person in, otherwise say why not.
    select s2.* into s
      from public.shifts s2 join public.events e2 on e2.id = s2.event_id
     where s2.id in (select ls.id from public._live_shifts(p_person.school_id, p_room, p_shift, p_at) ls)
       and e2.drop_in
     order by s2.starts_at desc limit 1
       for update of s2;
    if found then
      if s.grades is not null and p_person.role = 'student' and not (p_person.grade = any (s.grades)) then
        return public._err('grade_not_allowed', jsonb_build_object('shift', public._shift_json(s.id)));
      end if;
      select * into s from public.shifts where id = s.id;
      if s.confirmed_count >= s.capacity then
        return public._err('shift_full', jsonb_build_object('shift', public._shift_json(s.id)));
      end if;
      begin
        insert into public.signups (shift_id, person_id, slot) values (s.id, p_person.id, 'confirmed')
        returning * into g;
      exception when others then
        if sqlerrm = 'overlap' then
          return public._err('overlap', jsonb_build_object('shift', public._shift_json(s.id)));
        end if;
        raise;
      end;
      v_target_id := s.id;
    else
      if p_shift is null then
        select s3.id into v_other
          from public.shifts s3
          join public.events e3 on e3.id = s3.event_id
          join public.signups g3 on g3.shift_id = s3.id and g3.person_id = p_person.id
                                and g3.state = 'active' and g3.slot = 'confirmed'
         where s3.school_id = p_person.school_id and e3.archived_at is null
           and p_at >= s3.starts_at - make_interval(mins => sc.checkin_opens_minutes) and p_at <= s3.ends_at
           and s3.starts_at > p_at - interval '2 days'
           and public._room_of_shift(s3.id) is distinct from p_room
         order by s3.starts_at desc limit 1;
        if found then
          return public._err('wrong_room', jsonb_build_object(
            'your_shift', public._shift_json(v_other),
            'this_room', (select r.name from public.rooms r where r.id = p_room)));
        end if;
      end if;
      if v_live then
        return public._err('not_signed_up', jsonb_build_object('shift', (
          select public._shift_json(ls.id) from public._live_shifts(p_person.school_id, p_room, p_shift, p_at) ls limit 1)));
      end if;
      return public._err('no_shift', jsonb_build_object('this_room', (select r.name from public.rooms r where r.id = p_room)));
    end if;
  end if;

  select * into g from public.signups where shift_id = v_target_id and person_id = p_person.id and state = 'active';
  -- An offline door queue can land after the person already scanned in somewhere later. That newer session
  -- stands; this one is recorded as having ended when the next one began, and flagged for review.
  select min(x.checked_in_at) into v_next from public.sessions x
   where x.person_id = p_person.id and x.checked_in_at > p_at;
  if v_next is not null then
    v_reasons := v_reasons || array['out_of_order'];
  end if;
  begin
    -- Scanning in here while still open elsewhere (another room): walking in is the check-out there.
    update public.sessions set checked_out_at = p_at
     where person_id = p_person.id and checked_out_at is null and checked_in_at <= p_at;
    insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method, device_id,
                                 scan_ticket_id, attention_reasons)
    values (g.id, v_target_id, p_person.id, p_at, v_next, p_method, p_device_id, p_ticket, v_reasons)
    returning * into v_row;
  exception when unique_violation then
    return public._err('device_in_use', jsonb_build_object('shift', public._shift_json(v_target_id)));
  end;
  return public._scan_result('in', p_person, v_row);
end $$;

-- The success payload every scan path returns.
create or replace function public._scan_result(p_status text, p_person public.people, p_session public.sessions,
  p_from_shift uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.shifts; ev public.events; v_min integer; v_sess numeric(6,2); sc public.schools;
begin
  select * into s from public.shifts where id = p_session.shift_id;
  select * into ev from public.events where id = s.event_id;
  select * into sc from public.schools where id = s.school_id;
  v_min := case when p_session.checked_out_at is not null
                then floor(extract(epoch from p_session.checked_out_at - p_session.checked_in_at) / 60)::integer
           when p_status = 'just_in'
                then greatest(0, floor(extract(epoch from now() - p_session.checked_in_at) / 60)::integer)
           else 0 end;
  v_sess := case when p_session.checked_out_at is null then null
                 when ev.credit_rule = 'fixed' then ev.fixed_hours
                 else greatest(0, round(extract(epoch from
                   least(p_session.checked_out_at, s.ends_at) - greatest(p_session.checked_in_at, s.starts_at)) / 3600.0, 2))
            end;
  return jsonb_build_object(
    'ok', true, 'status', p_status, 'session_id', p_session.id,
    'at', case when p_status in ('out', 'already_out') then p_session.checked_out_at else p_session.checked_in_at end,
    'minutes', v_min,
    'shift', public._shift_json(s.id),
    'from_shift', case when p_from_shift is not null then public._shift_json(p_from_shift) end,
    'person', jsonb_build_object('id', p_person.id, 'role', p_person.role,
                                 'display_name', public._display_name(p_person.full_name)),
    'term_hours', case when p_person.role = 'student' then public._term_hours(p_person.id) end,
    'session_hours', case when p_person.role = 'student' then v_sess end,
    'goal', case when p_person.role = 'student' then sc.hours_goal end,
    'flagged', coalesce(p_session.needs_attention, false));
end $$;

-- ===================================================================== pairing a kiosk

-- Teacher: a six-digit code to type on the iPad. Single use, ten minutes, at most five live per school.
create or replace function public.create_kiosk_pairing(p_room_id uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_name text := btrim(coalesce(p_name, '')); v_code text; v_exp timestamptz; i integer;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(v_name) = 0 or length(v_name) > 40 then raise exception 'bad_name'; end if;
  if not exists (select 1 from public.rooms where id = p_room_id and school_id = v_t.school_id and archived_at is null) then
    raise exception 'room_not_found';
  end if;
  delete from public.kiosk_pairings where expires_at < now() - interval '1 hour';
  if (select count(*) from public.kiosk_pairings
       where school_id = v_t.school_id and used_at is null and expires_at > now()) >= 5 then
    raise exception 'too_many_pairings';
  end if;
  for i in 1..20 loop
    v_code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
    begin
      insert into public.kiosk_pairings (code, school_id, room_id, name, created_by)
      values (v_code, v_t.school_id, p_room_id, v_name, v_t.id) returning expires_at into v_exp;
      return jsonb_build_object('code', v_code, 'expires_at', v_exp, 'room_id', p_room_id, 'name', v_name);
    exception when unique_violation then
      null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

-- Service: the iPad types the code. Returns the raw token exactly once; only its sha256 is stored.
create or replace function public.pair_kiosk(p_code text, p_ip inet default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_p public.kiosk_pairings; v_token text; v_dev public.kiosk_devices; v_code text := btrim(coalesce(p_code, ''));
begin
  -- A missing address shares one bucket, so leaving it out never skips the limit.
  p_ip := coalesce(p_ip, '0.0.0.0'::inet);
  if (select count(*) from public.scan_attempts
       where kind = 'pair' and ip = p_ip and not ok and at > now() - interval '10 minutes') >= 10 then
    return public._err('rate_limited');
  end if;
  select * into v_p from public.kiosk_pairings
   where code = v_code and used_at is null and expires_at > now() for update;
  if not found then
    insert into public.scan_attempts (kind, ip, ok, error) values ('pair', p_ip, false, 'bad_code');
    return public._err('bad_code');
  end if;
  update public.kiosk_pairings set used_at = now() where code = v_p.code;
  v_token := public._random_token(32);
  insert into public.kiosk_devices (school_id, room_id, name, token_hash, paired_by, last_seen_at, last_ip)
  values (v_p.school_id, v_p.room_id, v_p.name, public._token_hash(v_token), v_p.created_by, now(), p_ip)
  returning * into v_dev;
  insert into public.scan_attempts (kind, ip, ok) values ('pair', p_ip, true);
  return jsonb_build_object('ok', true, 'token', v_token, 'device_id', v_dev.id,
    'room', jsonb_build_object('id', v_p.room_id, 'name', (select name from public.rooms where id = v_p.room_id)),
    'name', v_p.name);
end $$;

-- Teacher: unpair. restore_kiosk is the undo, within an hour.
create or replace function public.revoke_kiosk(p_device_id uuid) returns public.kiosk_devices
language plpgsql security definer set search_path = '' as $$
declare v_row public.kiosk_devices;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.kiosk_devices set revoked_at = coalesce(revoked_at, now())
   where id = p_device_id and school_id = public.current_school_id()
  returning * into v_row;
  if not found then raise exception 'device_not_found'; end if;
  return v_row;
end $$;

create or replace function public.restore_kiosk(p_device_id uuid) returns public.kiosk_devices
language plpgsql security definer set search_path = '' as $$
declare v_row public.kiosk_devices;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.kiosk_devices set revoked_at = null
   where id = p_device_id and school_id = public.current_school_id()
     and revoked_at is not null and revoked_at > now() - interval '1 hour'
  returning * into v_row;
  if not found then raise exception 'device_not_found'; end if;
  return v_row;
end $$;

-- Teacher: the PIN that guards the kiosk menu (4 to 6 digits). It is not the lock; Guided Access is.
create or replace function public.set_kiosk_pin(p_pin text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_t public.people;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then raise exception 'bad_pin'; end if;
  insert into public.kiosk_secrets (school_id, pin_hash)
  values (v_t.school_id, extensions.crypt(p_pin, extensions.gen_salt('bf')))
  on conflict (school_id) do update set pin_hash = excluded.pin_hash;
  update public.kiosk_devices set unlock_hash = null, unlocked_until = null, pin_fails = 0, pin_locked_until = null
   where school_id = v_t.school_id;
  return true;
end $$;

create or replace function public.kiosk_pin_is_set() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  return coalesce((select pin_hash is not null from public.kiosk_secrets where school_id = public.current_school_id()), false);
end $$;

-- Teacher: the room's poster code for the current term, made on first ask. Posters die with the term.
create or replace function public.room_poster(p_room_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_term uuid; v_code text;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.rooms where id = p_room_id and school_id = v_t.school_id) then
    raise exception 'room_not_found';
  end if;
  return public._room_poster(p_room_id);
end $$;

create or replace function public._room_poster(p_room_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_school uuid; v_term uuid; v_code text; i integer; j integer; b bytea;
  alpha constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  select school_id into v_school from public.rooms where id = p_room_id;
  v_term := public.term_for(v_school);
  if v_term is null then raise exception 'no_term'; end if;
  select code into v_code from public.room_posters where room_id = p_room_id and term_id = v_term;
  if found then return v_code; end if;
  for i in 1..20 loop
    b := extensions.gen_random_bytes(5);
    v_code := '';
    for j in 0..4 loop
      v_code := v_code || substr(alpha, (get_byte(b, j) % 31) + 1, 1);
    end loop;
    begin
      insert into public.room_posters (room_id, term_id, code) values (p_room_id, v_term, v_code)
      on conflict (room_id, term_id) do nothing;
      select code into v_code from public.room_posters where room_id = p_room_id and term_id = v_term;
      return v_code;
    exception when unique_violation then
      null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

-- ===================================================================== the kiosk screen

-- Service: what the iPad shows. Called every 3 seconds in a live shift and every 30 when idle.
-- Pass the previous call's next_since to get only newer events; null returns none (a fresh load flashes nothing).
-- Events can repeat across calls (the cursor overlaps by 10 seconds on purpose); dedupe on events[].id + at.
create or replace function public.kiosk_poll(p_token text, p_since timestamptz default null, p_ip inet default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d public.kiosk_devices; r public.rooms; v_live public.shifts[]; s public.shifts; o public.shifts;
  v_w bigint := floor(extract(epoch from now()) / 30); v_exp timestamptz;
  v_events jsonb := '[]'; v_here integer := 0; v_out integer := 0; v_next jsonb; v_code text;
  v_secs integer; v_overlap jsonb; v_shift jsonb;
begin
  d := public._device_by_token(p_token);
  if d.id is null then return jsonb_build_object('status', 'unknown'); end if;
  if d.revoked_at is not null then return jsonb_build_object('status', 'revoked'); end if;
  update public.kiosk_devices set last_seen_at = now(), last_ip = coalesce(p_ip, last_ip) where id = d.id;
  select * into r from public.rooms where id = d.room_id;

  v_exp := to_timestamp((v_w + 1) * 30);
  v_secs := greatest(0, ceil(extract(epoch from v_exp - now())))::integer;

  select array(select ls from public._live_shifts(d.school_id, d.room_id, null, now()) ls) into v_live;
  if coalesce(array_length(v_live, 1), 0) > 0 then
    s := v_live[1];
    v_code := public._code_for(d.secret, v_w);
    v_shift := public._shift_json(s.id);
    if array_length(v_live, 1) > 1 then
      o := v_live[2];
      v_overlap := jsonb_build_object('title', (select title from public.events where id = o.event_id), 'ends_at', o.ends_at);
    end if;
    select count(*) filter (where checked_out_at is null),
           count(*) filter (where checked_out_at is not null and not auto_closed)
      into v_here, v_out from public.sessions where shift_id = s.id;
    if p_since is not null then
      select coalesce(jsonb_agg(to_jsonb(x) order by x.at), '[]') into v_events from (
        select se.id, se.updated_at as at,
               case when se.checked_out_at is not null then 'out'
                    when 'chained' = any (se.attention_reasons) then 'chained'
                    else 'in' end as kind,
               public._display_name(p.full_name) as display_name,
               case when se.checked_out_at is not null
                    then floor(extract(epoch from se.checked_out_at - se.checked_in_at) / 60)::integer end as minutes
          from public.sessions se join public.people p on p.id = se.person_id
         where se.shift_id in (select (ls).id from unnest(v_live) ls)
           and se.updated_at > p_since and not se.auto_closed
           -- A chained scan closes A and opens B at one instant; only B's event is shown.
           and not (se.checked_out_at is not null and exists (
                 select 1 from public.sessions b where b.person_id = se.person_id and b.id <> se.id
                    and b.checked_in_at = se.checked_out_at and 'chained' = any (b.attention_reasons)))
         order by se.updated_at limit 50) x;
    end if;
  end if;

  select jsonb_build_object('title', e.title, 'starts_at', n.starts_at) into v_next
    from public.shifts n join public.events e on e.id = n.event_id
   where n.school_id = d.school_id and e.archived_at is null and n.qr_enabled and n.starts_at > now()
     and public._room_of_shift(n.id) = d.room_id
   order by n.starts_at limit 1;

  return jsonb_build_object(
    'status', 'ok',
    'device', jsonb_build_object('id', d.id, 'name', d.name),
    'room', jsonb_build_object('id', r.id, 'name', r.name),
    'shift', v_shift, 'overlap', v_overlap, 'next_shift', v_next,
    'code', v_code, 'seconds_left', v_secs, 'server_now', now(),
    'here', v_here, 'out', v_out, 'events', v_events,
    'next_since', now() - interval '10 seconds',
    -- No term yet (a fresh school): the screen still runs, there is just no poster code to show.
    'no_term', public.term_for(d.school_id) is null,
    'poster_code', case when public.term_for(d.school_id) is not null then public._room_poster(d.room_id) end,
    'pin_set', coalesce((select pin_hash is not null from public.kiosk_secrets where school_id = d.school_id), false));
end $$;

-- ===================================================================== the menu

-- The device behind a token when its menu is unlocked, else null.
create or replace function public._kiosk_unlocked(p_token text, p_nonce text) returns public.kiosk_devices
language plpgsql stable security definer set search_path = '' as $$
declare d public.kiosk_devices;
begin
  d := public._device_by_token(p_token);
  if d.id is null or d.revoked_at is not null or d.unlock_hash is null or d.unlocked_until is null
     or d.unlocked_until < now() or p_nonce is null or d.unlock_hash <> public._token_hash(p_nonce) then
    return null::public.kiosk_devices;
  end if;
  return d;
end $$;

-- Service: the PIN opens the kiosk menu for five minutes and returns the nonce the menu calls carry.
-- Five wrong PINs lock the device for five minutes. A wrong PIN returns, never raises, so the counter sticks.
create or replace function public.kiosk_unlock(p_token text, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d public.kiosk_devices; v_hash text; v_nonce text; v_fails smallint; v_until timestamptz;
begin
  d := public._device_by_token(p_token);
  if d.id is null then return public._err('unknown'); end if;
  -- Serialize concurrent guesses on this device so pin_fails cannot be read stale.
  select * into d from public.kiosk_devices where id = d.id for update;
  if d.revoked_at is not null then return public._err('revoked'); end if;
  if d.pin_locked_until is not null and d.pin_locked_until > now() then
    return public._err('locked', jsonb_build_object('locked_until', d.pin_locked_until));
  end if;
  select pin_hash into v_hash from public.kiosk_secrets where school_id = d.school_id;
  if v_hash is null then return public._err('no_pin'); end if;

  if p_pin is not null and extensions.crypt(p_pin, v_hash) = v_hash then
    v_nonce := public._random_token(16);
    v_until := now() + interval '5 minutes';
    update public.kiosk_devices set pin_fails = 0, pin_locked_until = null,
           unlock_hash = public._token_hash(v_nonce), unlocked_until = v_until where id = d.id;
    return jsonb_build_object('ok', true, 'nonce', v_nonce, 'unlocked_until', v_until);
  end if;

  v_fails := d.pin_fails + 1;
  if v_fails >= 5 then
    v_until := now() + interval '5 minutes';
    update public.kiosk_devices set pin_fails = 0, pin_locked_until = v_until where id = d.id;
    return public._err('locked', jsonb_build_object('locked_until', v_until));
  end if;
  update public.kiosk_devices set pin_fails = v_fails where id = d.id;
  return public._err('bad_pin', jsonb_build_object('tries_left', 5 - v_fails));
end $$;

-- Service: find a person by name for the kiosk's typed fallback. Needs the menu unlocked and three letters.
-- A signed-up shift offers its confirmed signups; a drop-in event offers the school's roster. Never more
-- than five rows, and never more than "First L." and a grade.
create or replace function public.kiosk_type_name(p_token text, p_nonce text, p_query text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d public.kiosk_devices; v_q text := btrim(coalesce(p_query, '')); v_rows jsonb; v_live uuid[];
begin
  d := public._kiosk_unlocked(p_token, p_nonce);
  if d.id is null then return public._err('unlock_required'); end if;
  if length(v_q) < 3 then return jsonb_build_object('ok', true, 'results', '[]'::jsonb); end if;
  v_q := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');
  select coalesce(array_agg(ls.id), '{}') into v_live from public._live_shifts(d.school_id, d.room_id, null, now()) ls;
  if cardinality(v_live) = 0 then return jsonb_build_object('ok', true, 'results', '[]'::jsonb); end if;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.sort_name), '[]') into v_rows from (
    select p.id as person_id, public._display_name(p.full_name) as display_name, p.grade, p.full_name as sort_name,
           exists (select 1 from public.sessions se
                    where se.person_id = p.id and se.checked_out_at is null and se.shift_id = any (v_live)) as checked_in
      from public.people p
     where p.school_id = d.school_id and p.status = 'active'
       and p.full_name ilike '%' || v_q || '%'
       and (exists (select 1 from public.signups g
                     where g.person_id = p.id and g.state = 'active' and g.slot = 'confirmed' and g.shift_id = any (v_live))
            or exists (select 1 from public.shifts s2 join public.events e2 on e2.id = s2.event_id
                        where e2.drop_in and s2.id = any (v_live)))
     order by p.full_name limit 5) x;
  return jsonb_build_object('ok', true, 'results', (select coalesce(jsonb_agg(r - 'sort_name'), '[]') from jsonb_array_elements(v_rows) r));
end $$;

-- Service: the typed-name check-in. Same toggle as a scan, flagged typed_name for review.
create or replace function public.kiosk_check_in_name(p_token text, p_nonce text, p_person_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d public.kiosk_devices; v_p public.people;
begin
  d := public._kiosk_unlocked(p_token, p_nonce);
  if d.id is null then return public._err('unlock_required'); end if;
  select * into v_p from public.people
   where id = p_person_id and school_id = d.school_id and status = 'active';
  if not found then return public._err('not_allowed'); end if;
  update public.kiosk_devices set last_seen_at = now() where id = d.id;
  return public._scan_core(v_p, d.room_id, null, now(), 'kiosk', null, null, false, array['typed_name']);
end $$;

create or replace function public.kiosk_set_room(p_token text, p_nonce text, p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d public.kiosk_devices;
begin
  d := public._kiosk_unlocked(p_token, p_nonce);
  if d.id is null then return public._err('unlock_required'); end if;
  if not exists (select 1 from public.rooms where id = p_room_id and school_id = d.school_id and archived_at is null) then
    return public._err('room_not_found');
  end if;
  update public.kiosk_devices set room_id = p_room_id where id = d.id;
  return jsonb_build_object('ok', true, 'room', jsonb_build_object('id', p_room_id,
    'name', (select name from public.rooms where id = p_room_id)));
end $$;

create or replace function public.kiosk_unpair(p_token text, p_nonce text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d public.kiosk_devices;
begin
  d := public._kiosk_unlocked(p_token, p_nonce);
  if d.id is null then return public._err('unlock_required'); end if;
  update public.kiosk_devices set revoked_at = now(), unlock_hash = null, unlocked_until = null where id = d.id;
  return jsonb_build_object('ok', true);
end $$;

-- ===================================================================== tickets and the scan

-- Service: the phone's camera opened /c/<code>. Validates the code at this very moment and writes a ticket
-- that remembers when the scan happened, so a slow sign-in still checks in at the scan time.
--   six digits: a device code (this window or the one before), else a shift code from a teacher's laptop
--   five letters: a room poster for the current term
create or replace function public.scan_ticket(p_code text, p_ip inet default null, p_ua text default null,
  p_device_cookie text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(btrim(coalesce(p_code, ''))); v_w bigint := floor(extract(epoch from now()) / 30);
  v_dev public.kiosk_devices; v_shift public.shifts; v_room uuid; v_school uuid; v_method text;
  v_ticket public.scan_tickets; v_limit integer; v_found boolean := false; v_shift_id uuid;
begin
  -- A missing address shares one bucket, so leaving it out never skips the limit.
  p_ip := coalesce(p_ip, '0.0.0.0'::inet);
  v_limit := case when exists (select 1 from public.schools s, unnest(s.network_cidrs) c where p_ip <<= c)
                  then 120 else 20 end;
  if (select count(*) from public.scan_attempts where kind = 'ticket' and ip = p_ip
        and at > now() - interval '1 minute') >= 600
     or (select count(*) from public.scan_attempts where kind = 'ticket' and ip = p_ip and not ok
           and at > now() - interval '1 minute') >= v_limit then
    return public._err('rate_limited');
  end if;
  if p_device_cookie is not null and (select count(*) from public.scan_attempts
       where kind = 'ticket' and device_cookie = p_device_cookie and at > now() - interval '1 minute') >= 20 then
    return public._err('rate_limited');
  end if;

  if v_code ~ '^[0-9]{6}$' then
    select d.* into v_dev from public.kiosk_devices d
     where d.revoked_at is null
       and (v_code = public._code_for(d.secret, v_w) or v_code = public._code_for(d.secret, v_w - 1))
     order by d.last_seen_at desc nulls last limit 1;
    if found then
      v_found := true; v_method := 'device_code'; v_room := v_dev.room_id; v_school := v_dev.school_id;
    else
      select s.* into v_shift from public.shifts s
        join public.shift_secrets ss on ss.shift_id = s.id
        join public.events e on e.id = s.event_id
        join public.schools sc on sc.id = s.school_id
       where e.archived_at is null and s.qr_enabled
         and now() >= s.starts_at - make_interval(mins => sc.checkin_opens_minutes) and now() <= s.ends_at
         and (v_code = public._code_for(ss.kiosk_secret, v_w) or v_code = public._code_for(ss.kiosk_secret, v_w - 1))
       order by s.starts_at desc limit 1;
      if found then
        v_found := true; v_method := 'kiosk_code'; v_shift_id := v_shift.id;
        v_room := public._room_of_shift(v_shift.id); v_school := v_shift.school_id;
      end if;
    end if;
  elsif v_code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$' then
    select r.id, r.school_id into v_room, v_school from public.room_posters rp
      join public.rooms r on r.id = rp.room_id
     where rp.code = v_code and r.archived_at is null and rp.term_id = public.term_for(r.school_id);
    if found then v_found := true; v_method := 'poster_code'; end if;
  end if;

  if not v_found then
    insert into public.scan_attempts (kind, ip, device_cookie, ok, error) values ('ticket', p_ip, p_device_cookie, false, 'bad_code');
    return public._err('bad_code');
  end if;

  insert into public.scan_tickets (school_id, device_id, shift_id, room_id, method, ip, ua, device_cookie)
  values (v_school, v_dev.id, v_shift_id, v_room, v_method, p_ip, left(p_ua, 300), p_device_cookie)
  returning * into v_ticket;
  insert into public.scan_attempts (kind, ip, device_cookie, ok) values ('ticket', p_ip, p_device_cookie, true);
  return jsonb_build_object('ok', true, 'ticket_id', v_ticket.id, 'method', v_method,
    'expires_at', v_ticket.expires_at, 'scanned_at', v_ticket.scanned_at,
    'room', (select r.name from public.rooms r where r.id = v_room));
end $$;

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
    if t.method = 'poster_code' then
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

-- ===================================================================== the pass and the door

-- A person's own pass seed, made on first ask. The phone turns it into a rotating QR with WebCrypto, offline.
create or replace function public.my_pass_seed() returns text
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_seed text;
begin
  select * into v_p from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then raise exception 'not_signed_in'; end if;
  insert into public.pass_seeds (person_id) values (v_p.id) on conflict (person_id) do nothing;
  select seed into v_seed from public.pass_seeds where person_id = v_p.id;
  return v_seed;
end $$;

-- Officer, staff or teacher: scan one pass at the door. Token: g1.<person id>.<window>.<mac>, where the mac is
-- the first 8 bytes (hex) of HMAC-SHA256(seed, "<person id>.<window>") and the window is 30 s of the phone's
-- clock. Windows within 2 of the scan are accepted and the skew is logged. Idempotent on p_item_id.
create or replace function public.door_scan(p_shift_id uuid, p_pass_token text, p_scanned_at timestamptz default null,
  p_item_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_a public.people; v_p public.people; v_old public.door_scans; v_parts text[]; v_pid uuid; v_w bigint; v_ws bigint;
  v_seed text; v_at timestamptz; v_item uuid := coalesce(p_item_id, gen_random_uuid()); v_res jsonb;
  v_reasons text[] := '{}'; v_signup uuid;
begin
  v_a := public._door_actor_late(p_shift_id);
  select * into v_old from public.door_scans where item_id = v_item;
  if found then
    if v_old.actor_id = v_a.id and v_old.shift_id = p_shift_id then return v_old.result; end if;
    return public._err('item_conflict');
  end if;

  v_at := greatest(least(coalesce(p_scanned_at, now()), now()), now() - interval '36 hours');
  v_parts := string_to_array(coalesce(p_pass_token, ''), '.');
  if cardinality(v_parts) <> 4 or v_parts[1] <> 'g1'
     or v_parts[2] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or v_parts[3] !~ '^[0-9]{1,12}$' or v_parts[4] !~ '^[0-9a-f]{16}$' then
    v_res := public._err('bad_pass');
  else
    v_pid := v_parts[2]::uuid; v_w := v_parts[3]::bigint;
    v_ws := floor(extract(epoch from v_at) / 30);
    select seed into v_seed from public.pass_seeds where person_id = v_pid;
    select * into v_p from public.people
     where id = v_pid and school_id = v_a.school_id and status = 'active';
    if v_seed is null or not found
       or v_parts[4] <> encode(substr(extensions.hmac(v_pid::text || '.' || v_w::text, v_seed, 'sha256'), 1, 8), 'hex') then
      v_res := public._err('bad_pass');
    elsif abs(v_w - v_ws) > 2 then
      v_res := public._err('pass_expired', jsonb_build_object('skew', v_w - v_ws));
    else
      if now() - v_at > interval '2 minutes' then v_reasons := array['offline_door']; end if;
      v_res := public._scan_core(v_p, public._room_of_shift(p_shift_id), p_shift_id, v_at, 'pass', null, null, false, v_reasons);
      if (v_res ->> 'ok')::boolean then
        select signup_id into v_signup from public.sessions where id = (v_res ->> 'session_id')::uuid;
        perform public._door_log(v_a, case when v_res ->> 'status' = 'out' then 'check_out' else 'check_in' end,
          p_shift_id, v_signup, v_p.id,
          jsonb_build_object('method', 'pass', 'status', v_res ->> 'status', 'item_id', v_item,
                             'skew_windows', v_w - v_ws, 'scanned_at', v_at));
      end if;
    end if;
  end if;
  v_res := v_res || jsonb_build_object('item_id', v_item);
  insert into public.door_scans (item_id, shift_id, actor_id, result) values (v_item, p_shift_id, v_a.id, v_res);
  return v_res;
end $$;

-- A queue of offline door scans: [{id, shift_id, token, scanned_at}]. One final result per item, in order.
-- An item that cannot land (a shift long over, a lost role) comes back as {ok: false, error}.
create or replace function public.door_sync(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare it jsonb; v_out jsonb := '[]'; v_res jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'bad_items'; end if;
  if jsonb_array_length(p_items) > 200 then raise exception 'too_many_items'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    begin
      v_res := public.door_scan((it ->> 'shift_id')::uuid, it ->> 'token', (it ->> 'scanned_at')::timestamptz,
                                (it ->> 'id')::uuid);
    exception when others then
      v_res := public._err(sqlerrm);
    end;
    v_out := v_out || jsonb_build_array(v_res || jsonb_build_object('id', it ->> 'id'));
  end loop;
  return v_out;
end $$;

-- ===================================================================== when did you leave?

-- The person's own answer for a session the system closed at zero.
create or replace function public.answer_leave_time(p_session_id uuid, p_at timestamptz) returns public.sessions
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; se public.sessions; s public.shifts; v_row public.sessions;
begin
  select * into v_p from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then raise exception 'not_signed_in'; end if;
  select * into se from public.sessions where id = p_session_id and person_id = v_p.id;
  if not found or not se.auto_closed then raise exception 'session_not_found'; end if;
  select * into s from public.shifts where id = se.shift_id;
  if p_at is null or p_at <= se.checked_in_at or p_at > s.ends_at then raise exception 'bad_leave_time'; end if;
  update public.sessions set claimed_out_at = p_at where id = se.id returning * into v_row;
  return v_row;
end $$;

-- Teacher: take the person's answer. One key closes the session at the claimed time and credits the hours.
create or replace function public.accept_leave_time(p_session_id uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; se public.sessions;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select se2.* into se from public.sessions se2 join public.shifts s on s.id = se2.shift_id
   where se2.id = p_session_id and s.school_id = v_t.school_id;
  if not found then raise exception 'session_not_found'; end if;
  if se.claimed_out_at is null or not se.auto_closed then raise exception 'no_leave_time'; end if;
  update public.sessions set checked_out_at = claimed_out_at, auto_closed = false
   where id = se.id and auto_closed and claimed_out_at is not null;
  if not found then raise exception 'no_leave_time'; end if;
  return public._credit_signup(se.signup_id, v_t.id);
end $$;

-- ===================================================================== housekeeping

create or replace function public.sweep_kiosk() returns void
language sql security definer set search_path = '' as $$
  delete from public.scan_tickets where scanned_at < now() - interval '1 day';
  delete from public.scan_attempts where at < now() - interval '1 day';
  delete from public.kiosk_pairings where expires_at < now() - interval '1 day';
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('sweep-kiosk') where exists (select 1 from cron.job where jobname = 'sweep-kiosk');
    perform cron.schedule('sweep-kiosk', '17 * * * *', 'select public.sweep_kiosk()');
  end if;
end $$;

-- ===================================================================== grants

-- Nothing here is callable by default. Teacher and person actions go to signed-in users, whose bodies check
-- the role; everything the server runs on someone's behalf goes to the service role only; helpers stay private.
revoke all on function
  public._display_name(text), public._room_name(uuid), public._shift_json(uuid), public._err(text, jsonb),
  public._ip_on_network(uuid, inet), public._token_hash(text), public._random_token(integer),
  public._device_by_token(text), public._live_shifts(uuid, uuid, uuid, timestamptz), public._term_hours(uuid),
  public._room_of_shift(uuid), public._room_poster(uuid), public._kiosk_unlocked(text, text),
  public._scan_core(public.people, uuid, uuid, timestamptz, text, text, uuid, boolean, text[]),
  public._scan_result(text, public.people, public.sessions, uuid), public.sessions_touch(),
  public._door_actor_late(uuid), public.sweep_kiosk(),
  public.create_kiosk_pairing(uuid, text), public.pair_kiosk(text, inet), public.revoke_kiosk(uuid),
  public.restore_kiosk(uuid), public.set_kiosk_pin(text), public.kiosk_pin_is_set(), public.room_poster(uuid),
  public.kiosk_poll(text, timestamptz, inet), public.kiosk_unlock(text, text),
  public.kiosk_type_name(text, text, text), public.kiosk_check_in_name(text, text, uuid),
  public.kiosk_set_room(text, text, uuid), public.kiosk_unpair(text, text),
  public.scan_ticket(text, inet, text, text), public.scan(uuid, uuid, text, boolean),
  public.my_pass_seed(), public.door_scan(uuid, text, timestamptz, uuid), public.door_sync(jsonb),
  public.answer_leave_time(uuid, timestamptz), public.accept_leave_time(uuid)
  from public, anon, authenticated;

grant execute on function
  public.create_kiosk_pairing(uuid, text), public.revoke_kiosk(uuid), public.restore_kiosk(uuid),
  public.set_kiosk_pin(text), public.kiosk_pin_is_set(), public.room_poster(uuid), public.my_pass_seed(),
  public.door_scan(uuid, text, timestamptz, uuid), public.door_sync(jsonb),
  public.answer_leave_time(uuid, timestamptz), public.accept_leave_time(uuid)
  to authenticated;

grant execute on function
  public.pair_kiosk(text, inet), public.kiosk_poll(text, timestamptz, inet), public.kiosk_unlock(text, text),
  public.kiosk_type_name(text, text, text), public.kiosk_check_in_name(text, text, uuid),
  public.kiosk_set_room(text, text, uuid), public.kiosk_unpair(text, text),
  public.scan_ticket(text, inet, text, text), public.scan(uuid, uuid, text, boolean)
  to service_role;
