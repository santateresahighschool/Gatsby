-- Signups, the waitlist and every rule that protects a count (ADR 0004).
-- Errors are raised as plain messages that are stable codes: shift_full is not
-- raised because a full shift waitlists, but shift_closed, overlap,
-- shift_started, grade_not_allowed and so on are.

create table public.signups (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  shift_id uuid not null references public.shifts (id),
  person_id uuid not null references public.people (id),
  slot text not null check (slot in ('confirmed', 'waitlist')),
  state text not null default 'active' check (state in ('active', 'cancelled', 'removed')),
  request_id uuid,
  overlap_override_by uuid references public.people (id),
  overlap_override_reason text,
  promoted_at timestamptz,
  review_status text not null default 'pending' check (review_status in ('pending', 'present', 'absent')),
  reviewed_by uuid references public.people (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint signups_waitlisted_cannot_attend check (review_status <> 'present' or slot = 'confirmed'),
  constraint signups_override_has_reason check (overlap_override_by is null or length(trim(coalesce(overlap_override_reason, ''))) > 0)
);
create unique index signups_one_active on public.signups (shift_id, person_id) where state = 'active';
create unique index signups_idempotent on public.signups (person_id, request_id) where request_id is not null;
create index signups_person on public.signups (person_id);
create index signups_waitlist on public.signups (shift_id, seq) where state = 'active' and slot = 'waitlist';

-- A student cannot hold overlapping shifts unless a teacher overrides, and the override is recorded.
create function public.signups_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.shifts;
begin
  if new.state = 'active' and (tg_op = 'INSERT' or old.state <> 'active') and new.overlap_override_by is null then
    select * into s from public.shifts where id = new.shift_id;
    if exists (
      select 1 from public.signups o join public.shifts os on os.id = o.shift_id
       where o.person_id = new.person_id and o.state = 'active' and o.id <> new.id
         and tstzrange(os.starts_at, os.ends_at) && tstzrange(s.starts_at, s.ends_at)
    ) then
      raise exception 'overlap';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger signups_guard before insert or update on public.signups
  for each row execute function public.signups_guard();

-- Recount and promote under the shift row lock. First in line is promoted when a spot opens.
create function public.refresh_shift(p_shift_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.shifts;
  v_conf integer;
  v_wait integer;
  v_next uuid;
begin
  select * into s from public.shifts where id = p_shift_id for update;
  loop
    select count(*) filter (where slot = 'confirmed'), count(*) filter (where slot = 'waitlist')
      into v_conf, v_wait
      from public.signups where shift_id = p_shift_id and state = 'active';
    exit when v_conf >= s.capacity or v_wait = 0;
    select id into v_next from public.signups
     where shift_id = p_shift_id and state = 'active' and slot = 'waitlist' order by seq limit 1;
    update public.signups set slot = 'confirmed', promoted_at = now() where id = v_next;
  end loop;
  update public.shifts set confirmed_count = v_conf, waitlist_count = v_wait where id = p_shift_id;
end $$;

create function public.signups_refresh() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then return null; end if;
  perform public.refresh_shift(coalesce(new.shift_id, old.shift_id));
  return null;
end $$;
create trigger signups_refresh after insert or update of slot, state or delete on public.signups
  for each row execute function public.signups_refresh();

create function public.shifts_capacity_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then return null; end if;
  perform public.refresh_shift(new.id);
  return null;
end $$;
create trigger shifts_capacity_changed after update of capacity on public.shifts
  for each row execute function public.shifts_capacity_changed();

-- Student signs up. Idempotent on request id; a full shift waitlists.
create function public.sign_up(p_shift_id uuid, p_request_id uuid default gen_random_uuid())
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people;
  s public.shifts;
  v_row public.signups;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;

  select * into v_row from public.signups where person_id = v_p.id and request_id = p_request_id;
  if found then return v_row; end if;

  select sh.* into s from public.shifts sh join public.events e on e.id = sh.event_id
   where sh.id = p_shift_id and sh.school_id = v_p.school_id and e.archived_at is null
     and (sh.publish_at is null or sh.publish_at <= now())
   for update of sh;
  if not found then raise exception 'shift_not_found'; end if;
  if now() >= s.starts_at - make_interval(mins => s.close_minutes_before) then raise exception 'shift_closed'; end if;
  if s.grades is not null and not (v_p.grade = any (s.grades)) then raise exception 'grade_not_allowed'; end if;
  if exists (select 1 from public.signups where shift_id = s.id and person_id = v_p.id and state = 'active') then
    raise exception 'already_signed_up';
  end if;

  insert into public.signups (shift_id, person_id, slot, request_id)
  values (s.id, v_p.id, case when s.confirmed_count < s.capacity then 'confirmed' else 'waitlist' end, p_request_id)
  returning * into v_row;
  return v_row;
end $$;

-- Student cancels their own signup, never after the shift starts.
create function public.cancel_signup(p_signup_id uuid) returns public.signups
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
  update public.signups set state = 'cancelled' where id = p_signup_id returning * into v_row;
  return v_row;
end $$;

-- Teacher adds a student to a shift, optionally overriding an overlap with a recorded reason.
create function public.teacher_add_signup(p_shift_id uuid, p_person_id uuid,
  p_override boolean default false, p_reason text default null)
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people;
  s public.shifts;
  v_row public.signups;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into s from public.shifts where id = p_shift_id and school_id = v_t.school_id for update;
  if not found then raise exception 'shift_not_found'; end if;
  if not exists (select 1 from public.people where id = p_person_id and school_id = v_t.school_id and role = 'student') then
    raise exception 'person_not_found';
  end if;
  if exists (select 1 from public.signups where shift_id = s.id and person_id = p_person_id and state = 'active') then
    raise exception 'already_signed_up';
  end if;
  insert into public.signups (shift_id, person_id, slot, overlap_override_by, overlap_override_reason)
  values (s.id, p_person_id, case when s.confirmed_count < s.capacity then 'confirmed' else 'waitlist' end,
          case when p_override then v_t.id end, case when p_override then p_reason end)
  returning * into v_row;
  return v_row;
end $$;

create function public.remove_signup(p_signup_id uuid) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare v_row public.signups;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.signups g set state = 'removed'
   from public.shifts s
   where g.id = p_signup_id and s.id = g.shift_id and s.school_id = public.current_school_id()
  returning g.* into v_row;
  if not found then raise exception 'signup_not_found'; end if;
  return v_row;
end $$;

-- Teacher creates a repeating series in the school's timezone, skipping no-school days.
-- Local wall-clock times are converted per date, so daylight saving is followed.
create function public.generate_shifts(p_event_id uuid, p_from date, p_until date,
  p_weekdays smallint[], p_start time, p_end time, p_capacity integer)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_school public.schools;
  v_series uuid := gen_random_uuid();
  v_n integer := 0;
  d date;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select sc.* into v_school from public.schools sc join public.events e on e.school_id = sc.id
   where e.id = p_event_id and sc.id = public.current_school_id();
  if not found then raise exception 'event_not_found'; end if;
  if p_until < p_from or p_until - p_from > 400 then raise exception 'bad_range'; end if;
  if p_end <= p_start then raise exception 'bad_times'; end if;

  for d in select g::date from generate_series(p_from, p_until, interval '1 day') g loop
    if extract(isodow from d)::smallint = any (p_weekdays) and not (d = any (v_school.no_school_dates)) then
      insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, series_id)
      values (p_event_id, v_school.id,
              (d + p_start) at time zone v_school.timezone,
              (d + p_end) at time zone v_school.timezone,
              p_capacity, v_series);
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
