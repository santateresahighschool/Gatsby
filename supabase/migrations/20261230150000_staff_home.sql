-- Staff home (ADR 0030): the data behind /duties.
-- open_staff_shifts lists the staff and both shifts a staffer can claim, with their own state and any clash.
-- staff_drop enforces the late-drop rule (a reason inside the cutoff, default 48 h) and tells the admins in-app
-- through staff_alerts; cancel_signup gets the same rule so the reason cannot be skipped by calling it directly.
-- Idempotent: create or replace, if not exists, drop policy if exists.

create index if not exists shifts_school_starts on public.shifts (school_id, starts_at) where cancelled_at is null;

-- ---------- in-app alerts for admins ----------

create table if not exists public.staff_alerts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  kind text not null check (kind in ('dropped_late')),
  person_id uuid not null references public.people (id) on delete cascade,
  shift_id uuid not null references public.shifts (id) on delete cascade,
  signup_id uuid not null references public.signups (id) on delete cascade,
  reason text not null check (length(trim(reason)) > 0 and length(reason) <= 200),
  created_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  seen_at timestamptz,
  seen_by uuid references public.people (id)
);
create index if not exists staff_alerts_open on public.staff_alerts (school_id, created_at desc)
  where seen_at is null and withdrawn_at is null;
alter table public.staff_alerts enable row level security;
drop policy if exists staff_alerts_read on public.staff_alerts;
create policy staff_alerts_read on public.staff_alerts for select to authenticated
  using (school_id = public.current_school_id() and public.is_admin());
revoke all on public.staff_alerts from anon, authenticated;
grant select on public.staff_alerts to authenticated;

-- Hours before start inside which a staff drop needs a reason. A school may set staff.drop_cutoff_hours in settings.
create or replace function public._staff_drop_cutoff(p_school uuid) returns interval
language sql stable security definer set search_path = '' as $$
  select make_interval(hours => coalesce((select (s.settings ->> 'staff.drop_cutoff_hours')::int
                                            from public.schools s where s.id = p_school), 48))
$$;

create or replace function public._me_staff() returns public.people
language plpgsql stable security definer set search_path = '' as $$
declare v public.people;
begin
  select * into v from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found or v.role <> 'staff' then raise exception 'not_staff'; end if;
  return v;
end $$;

-- ---------- what a staffer can claim ----------

create or replace function public.open_staff_shifts(p_from date, p_to date)
returns table (
  shift_id uuid, event_id uuid, event_title text, role_name text, location text,
  starts_at timestamptz, ends_at timestamptz, capacity integer, confirmed_count integer, waitlist_count integer,
  pay text, fixed_hours numeric, closed boolean,
  mine_signup_id uuid, mine_slot text, mine_position integer, clash_title text)
language plpgsql stable security definer set search_path = '' as $$
declare v_me public.people; v_tz text;
begin
  v_me := public._me_staff();
  select timezone into v_tz from public.schools where id = v_me.school_id;
  return query
  select s.id, s.event_id, e.title, s.role_name, coalesce(nullif(s.location, ''), e.location),
         s.starts_at, s.ends_at, s.capacity, s.confirmed_count, s.waitlist_count,
         s.pay, coalesce(s.fixed_hours, e.fixed_hours),
         (s.closed_at is not null or now() >= s.starts_at - make_interval(mins => s.close_minutes_before)),
         m.id, m.slot,
         case when m.slot = 'waitlist' then
           (select count(*)::int from public.signups w
             where w.shift_id = s.id and w.state = 'active' and w.slot = 'waitlist' and w.seq <= m.seq) end,
         case when m.id is null then
           (select coalesce(os.role_name || ' · ' || oe.title, oe.title)
              from public.signups o join public.shifts os on os.id = o.shift_id join public.events oe on oe.id = os.event_id
             where o.person_id = v_me.id and o.state = 'active' and o.shift_id <> s.id
               and tstzrange(os.starts_at, os.ends_at) && tstzrange(s.starts_at, s.ends_at)
             order by os.starts_at limit 1) end
    from public.shifts s
    join public.events e on e.id = s.event_id
    left join public.signups m on m.shift_id = s.id and m.person_id = v_me.id and m.state = 'active'
   where s.school_id = v_me.school_id
     and s.cancelled_at is null
     and s.audience in ('staff', 'both')
     and e.archived_at is null
     and (s.publish_at is null or s.publish_at <= now())
     and s.starts_at > now()
     and s.starts_at >= (p_from::timestamp at time zone v_tz)
     and s.starts_at < ((p_to + 1)::timestamp at time zone v_tz)
   order by s.starts_at, s.position, s.role_name;
end $$;

-- Who else from staff is on that night: first name and last initial only, never students.
create or replace function public.staff_on_night(p_shift uuid)
returns table (name text, role_name text, starts_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_me public.people; v_event uuid;
begin
  v_me := public._me_staff();
  select s.event_id into v_event from public.shifts s
   where s.id = p_shift and s.school_id = v_me.school_id and s.audience in ('staff', 'both');
  if not found then raise exception 'shift_not_found'; end if;
  return query
  select split_part(p.full_name, ' ', 1) || coalesce(' ' || nullif(left(split_part(p.full_name, ' ', 2), 1), '') || '.', ''),
         s.role_name, s.starts_at
    from public.signups g
    join public.shifts s on s.id = g.shift_id
    join public.people p on p.id = g.person_id
   where s.event_id = v_event and s.cancelled_at is null and g.state = 'active' and g.slot = 'confirmed'
     and p.role = 'staff' and p.id <> v_me.id
   order by s.starts_at, p.full_name;
end $$;

-- ---------- dropping ----------

-- The late-drop rule in one place. A signup made in the last five minutes is an Undo, not a drop, unless the
-- person already dropped this shift once (an Undo of a late drop re-creates the signup, and must not reset the clock).
create or replace function public._staff_late(p_row public.signups, s public.shifts) returns boolean
language sql stable security definer set search_path = '' as $$
  select now() >= s.starts_at - public._staff_drop_cutoff(s.school_id)
     and (p_row.created_at < now() - interval '5 minutes'
          or exists (select 1 from public.signups o
                      where o.shift_id = s.id and o.person_id = p_row.person_id and o.id <> p_row.id and o.state = 'cancelled'))
$$;

-- Student or staff cancels their own signup, never after the shift starts. Staff inside the cutoff go through staff_drop.
create or replace function public.cancel_signup(p_signup_id uuid) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people;
  v_row public.signups;
  s public.shifts;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  select * into v_row from public.signups where id = p_signup_id and person_id = v_p.id;
  if not found then raise exception 'signup_not_found'; end if;
  if v_row.state <> 'active' then return v_row; end if;
  select * into s from public.shifts where id = v_row.shift_id;
  if now() >= s.starts_at then raise exception 'shift_started'; end if;
  if v_p.role = 'staff' and v_row.slot = 'confirmed' and public._staff_late(v_row, s) then raise exception 'reason_required'; end if;
  update public.signups set state = 'cancelled' where id = p_signup_id returning * into v_row;
  return v_row;
end $$;

create or replace function public.staff_drop(p_signup uuid, p_reason text default null) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_me public.people;
  v_row public.signups;
  s public.shifts;
  v_late boolean;
begin
  v_me := public._me_staff();
  select * into v_row from public.signups where id = p_signup and person_id = v_me.id for update;
  if not found then raise exception 'signup_not_found'; end if;
  if v_row.state <> 'active' then return v_row; end if;
  select * into s from public.shifts where id = v_row.shift_id;
  if now() >= s.starts_at then raise exception 'shift_started'; end if;
  v_late := v_row.slot = 'confirmed' and public._staff_late(v_row, s);
  if v_late and length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  update public.signups set state = 'cancelled' where id = p_signup returning * into v_row;
  if v_late then
    insert into public.staff_alerts (school_id, kind, person_id, shift_id, signup_id, reason)
    values (s.school_id, 'dropped_late', v_me.id, s.id, v_row.id, left(trim(p_reason), 200));
  end if;
  return v_row;
end $$;

-- Undo of a drop: sign up again (the spot may have gone to the waitlist meanwhile) and withdraw the alert.
create or replace function public.undo_staff_drop(p_signup uuid, p_request_id uuid default gen_random_uuid())
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; v_old public.signups; v_row public.signups;
begin
  v_me := public._me_staff();
  select * into v_old from public.signups where id = p_signup and person_id = v_me.id;
  if not found then raise exception 'signup_not_found'; end if;
  if v_old.state = 'active' then return v_old; end if;
  v_row := public.sign_up(v_old.shift_id, p_request_id);
  update public.staff_alerts set withdrawn_at = now() where signup_id = p_signup and withdrawn_at is null;
  return v_row;
end $$;

-- Admin marks a late-drop alert as seen.
create or replace function public.see_staff_alert(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.staff_alerts set seen_at = now(), seen_by = public.current_person_id()
   where id = p_id and school_id = public.current_school_id() and seen_at is null;
end $$;

revoke execute on function public._staff_drop_cutoff(uuid), public._me_staff(), public._staff_late(public.signups, public.shifts)
  from public, anon, authenticated;
revoke execute on function public.open_staff_shifts(date, date), public.staff_on_night(uuid),
  public.staff_drop(uuid, text), public.undo_staff_drop(uuid, uuid), public.see_staff_alert(uuid) from public, anon;
grant execute on function public.open_staff_shifts(date, date), public.staff_on_night(uuid),
  public.staff_drop(uuid, text), public.undo_staff_drop(uuid, uuid), public.see_staff_alert(uuid),
  public.cancel_signup(uuid) to authenticated;
