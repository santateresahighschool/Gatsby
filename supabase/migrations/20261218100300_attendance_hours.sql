-- Check-in and out (ADR 0005), the append-only hours ledger and review (ADR 0004, 0011).

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  signup_id uuid not null unique references public.signups (id),
  shift_id uuid not null references public.shifts (id),
  person_id uuid not null references public.people (id),
  checked_in_at timestamptz not null,
  checked_out_at timestamptz,
  method text not null check (method in ('kiosk_code', 'poster_code', 'kiosk', 'teacher')),
  auto_closed boolean not null default false,
  device_id text,
  created_at timestamptz not null default now(),
  constraint sessions_out_after_in check (checked_out_at is null or checked_out_at >= checked_in_at)
);
-- One device per student per shift.
create unique index sessions_one_device on public.sessions (shift_id, device_id) where device_id is not null;
create index sessions_shift on public.sessions (shift_id);

create function public.sessions_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g public.signups;
begin
  select * into g from public.signups where id = new.signup_id;
  if g.slot <> 'confirmed' or g.state <> 'active' then raise exception 'waitlisted_cannot_attend'; end if;
  new.shift_id := g.shift_id;
  new.person_id := g.person_id;
  return new;
end $$;
create trigger sessions_guard before insert on public.sessions
  for each row execute function public.sessions_guard();

create table public.hours_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  person_id uuid not null references public.people (id),
  hours numeric(5,2) not null check (hours > 0),
  description text not null check (length(trim(description)) > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.people (id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);

-- The ledger. Rows are appended and voided with a reason, never deleted or edited.
create table public.hours_entries (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  person_id uuid not null references public.people (id),
  kind text not null check (kind in ('shift', 'manual', 'request')),
  hours numeric(6,2) not null check (hours <> 0),
  reason text not null check (length(trim(reason)) > 0),
  signup_id uuid references public.signups (id),
  request_id uuid references public.hours_requests (id),
  effective_at timestamptz not null default now(),
  created_by uuid references public.people (id),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.people (id),
  void_reason text,
  constraint hours_entries_void_complete check ((voided_at is null) = (void_reason is null)),
  constraint hours_entries_kind_link check (
    (kind = 'shift' and signup_id is not null) or (kind = 'request' and request_id is not null) or kind = 'manual')
);
-- The same session is never credited twice.
create unique index hours_one_credit_per_signup on public.hours_entries (signup_id)
  where kind = 'shift' and voided_at is null;
create index hours_person on public.hours_entries (person_id);

create function public.hours_entries_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'ledger_is_append_only'; end if;
  if old.voided_at is not null
     or (to_jsonb(new) - 'voided_at' - 'voided_by' - 'void_reason')
        is distinct from (to_jsonb(old) - 'voided_at' - 'voided_by' - 'void_reason') then
    raise exception 'ledger_is_append_only';
  end if;
  return new;
end $$;
create trigger hours_entries_immutable before update or delete on public.hours_entries
  for each row execute function public.hours_entries_immutable();

-- Students' credited hours. Voided and future-dated entries do not count.
create view public.person_hours with (security_invoker = true) as
select p.id as person_id, p.school_id, p.full_name, p.grade,
       coalesce(sum(h.hours) filter (where h.voided_at is null and h.effective_at <= now()), 0)::numeric(8,2) as hours
  from public.people p
  left join public.hours_entries h on h.person_id = p.id
 where p.role = 'student'
 group by p.id;

-- Ranks within the caller's school. Security definer so students see names and
-- hours only through this function, never other students' rows.
create function public.leaderboard(p_grade smallint default null)
returns table (person_id uuid, full_name text, grade smallint, hours numeric, rank bigint)
language sql stable security definer set search_path = '' as $$
  select ph.person_id, ph.full_name, ph.grade, ph.hours,
         rank() over (order by ph.hours desc)
    from public.person_hours ph
    join public.people p on p.id = ph.person_id and p.status = 'active'
   where ph.school_id = public.current_school_id() and (p_grade is null or ph.grade = p_grade)
   order by ph.hours desc, ph.full_name
$$;

-- ---------- rotating code ----------

create function public._code_for(p_secret text, p_window bigint) returns text
language sql immutable set search_path = '' as $$
  select lpad((((get_byte(h, 0)::bigint << 24) | (get_byte(h, 1)::bigint << 16)
              | (get_byte(h, 2)::bigint << 8) | get_byte(h, 3)::bigint) % 1000000)::text, 6, '0')
  from (select extensions.hmac(p_window::text, p_secret, 'sha256') as h) x
$$;

-- Teacher kiosk: the current 30 second code and when it dies.
create function public.kiosk_code(p_shift_id uuid) returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_secret text; v_w bigint := floor(extract(epoch from now()) / 30);
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select ss.kiosk_secret into v_secret from public.shift_secrets ss join public.shifts s on s.id = ss.shift_id
   where ss.shift_id = p_shift_id and s.school_id = public.current_school_id();
  if not found then raise exception 'shift_not_found'; end if;
  return query select public._code_for(v_secret, v_w), to_timestamp((v_w + 1) * 30);
end $$;

-- Which kind of code this is, or null. The kiosk code is accepted for its window and
-- the one before it (a scan that lands as the code rolls); the poster code only
-- inside the shift window. The caller has already checked the window.
create function public._code_method(p_shift_id uuid, p_code text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare ss public.shift_secrets; v_w bigint := floor(extract(epoch from now()) / 30);
begin
  select * into ss from public.shift_secrets where shift_id = p_shift_id;
  if p_code = public._code_for(ss.kiosk_secret, v_w) or p_code = public._code_for(ss.kiosk_secret, v_w - 1) then
    return 'kiosk_code';
  end if;
  if upper(p_code) = ss.poster_code then return 'poster_code'; end if;
  return null;
end $$;

create function public.check_in(p_shift_id uuid, p_code text, p_device_id text default null)
returns public.sessions
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people;
  s public.shifts;
  ev public.events;
  sc public.schools;
  g public.signups;
  v_method text;
  v_row public.sessions;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  select * into s from public.shifts where id = p_shift_id and school_id = v_p.school_id for update;
  if not found or not s.qr_enabled then raise exception 'shift_not_found'; end if;
  select * into ev from public.events where id = s.event_id;
  select * into sc from public.schools where id = s.school_id;
  if now() < s.starts_at - make_interval(mins => sc.checkin_opens_minutes) or now() > s.ends_at then
    raise exception 'outside_window';
  end if;
  v_method := public._code_method(s.id, p_code);
  if v_method is null then raise exception 'bad_code'; end if;

  select * into g from public.signups where shift_id = s.id and person_id = v_p.id and state = 'active';
  if not found then
    if not ev.drop_in then raise exception 'not_signed_up'; end if;
    insert into public.signups (shift_id, person_id, slot) values (s.id, v_p.id, 'confirmed') returning * into g;
  elsif g.slot = 'waitlist' then
    raise exception 'waitlisted_cannot_attend';
  end if;

  if exists (select 1 from public.sessions where signup_id = g.id) then raise exception 'already_checked_in'; end if;
  if p_device_id is not null and exists (select 1 from public.sessions where shift_id = s.id and device_id = p_device_id) then
    raise exception 'device_in_use';
  end if;

  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method, device_id)
  values (g.id, s.id, v_p.id, now(), v_method, p_device_id)
  returning * into v_row;
  return v_row;
end $$;

create function public.check_out(p_shift_id uuid, p_code text)
returns public.sessions
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people;
  s public.shifts;
  sc public.schools;
  v_row public.sessions;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' then raise exception 'not_a_student'; end if;
  select * into s from public.shifts where id = p_shift_id and school_id = v_p.school_id;
  if not found then raise exception 'shift_not_found'; end if;
  select * into sc from public.schools where id = s.school_id;
  if now() > s.ends_at + make_interval(mins => sc.checkin_opens_minutes) then raise exception 'outside_window'; end if;
  if public._code_method(s.id, p_code) is null then raise exception 'bad_code'; end if;

  update public.sessions set checked_out_at = now()
   where shift_id = s.id and person_id = v_p.id and checked_out_at is null
  returning * into v_row;
  if not found then raise exception 'not_checked_in'; end if;
  return v_row;
end $$;

-- Teacher adds or fixes any session by hand; the kiosk's type-your-name fallback uses method 'kiosk'.
create function public.teacher_set_session(p_signup_id uuid, p_in timestamptz, p_out timestamptz,
  p_method text default 'teacher')
returns public.sessions
language plpgsql security definer set search_path = '' as $$
declare v_row public.sessions;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if p_method not in ('teacher', 'kiosk') then raise exception 'bad_method'; end if;
  if not exists (select 1 from public.signups g join public.shifts s on s.id = g.shift_id
                  where g.id = p_signup_id and s.school_id = public.current_school_id()) then
    raise exception 'signup_not_found';
  end if;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method)
  values (p_signup_id, gen_random_uuid(), gen_random_uuid(), p_in, p_out, p_method)
  on conflict (signup_id) do update
    set checked_in_at = excluded.checked_in_at, checked_out_at = excluded.checked_out_at, auto_closed = false
  returning * into v_row;
  return v_row;
end $$;

-- A forgotten check-out is closed at the shift's end and left pending for triage
-- instead of earning open-ended hours. Scheduled every five minutes.
create function public.close_stale_sessions() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  update public.sessions se set checked_out_at = s.ends_at, auto_closed = true
    from public.shifts s
   where s.id = se.shift_id and se.checked_out_at is null and s.ends_at < now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ---------- hours ----------

-- Internal: credit one signup per the event's credit rule, voiding any earlier credit.
create function public._credit_signup(p_signup_id uuid, p_actor uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  g public.signups; s public.shifts; ev public.events; se public.sessions;
  v_hours numeric(6,2);
begin
  select * into g from public.signups where id = p_signup_id;
  select * into s from public.shifts where id = g.shift_id;
  select * into ev from public.events where id = s.event_id;
  select * into se from public.sessions where signup_id = g.id;

  update public.hours_entries set voided_at = now(), voided_by = p_actor, void_reason = 'recomputed'
   where signup_id = g.id and kind = 'shift' and voided_at is null;

  if ev.credit_rule = 'fixed' then
    v_hours := ev.fixed_hours;
  else
    v_hours := round(extract(epoch from
      least(coalesce(se.checked_out_at, s.ends_at), s.ends_at) - greatest(coalesce(se.checked_in_at, s.starts_at), s.starts_at)
    ) / 3600.0, 2);
  end if;
  if v_hours > 0 then
    insert into public.hours_entries (school_id, person_id, kind, hours, reason, signup_id, effective_at, created_by)
    values (s.school_id, g.person_id, 'shift', v_hours, ev.title, g.id, s.ends_at, p_actor);
  end if;
  update public.signups set review_status = 'present', reviewed_by = p_actor, reviewed_at = now() where id = g.id;
  return coalesce(v_hours, 0);
end $$;

-- Teacher review: true is present, false is absent, null puts it back to pending.
-- Un-marking voids the hours entry instead of deleting it.
create function public.review_signup(p_signup_id uuid, p_present boolean) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; g public.signups; s public.shifts; se public.sessions;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select g2.* into g from public.signups g2 join public.shifts s2 on s2.id = g2.shift_id
   where g2.id = p_signup_id and s2.school_id = v_t.school_id;
  if not found then raise exception 'signup_not_found'; end if;
  select * into s from public.shifts where id = g.shift_id;

  if p_present is true then
    if g.slot <> 'confirmed' or g.state <> 'active' then raise exception 'waitlisted_cannot_attend'; end if;
    if now() < s.starts_at then raise exception 'shift_not_started'; end if;
    insert into public.sessions as t (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method)
    values (g.id, g.shift_id, g.person_id, s.starts_at, least(now(), s.ends_at), 'teacher')
    on conflict (signup_id) do update
      set checked_out_at = coalesce(t.checked_out_at, least(now(), s.ends_at));
    perform public._credit_signup(g.id, v_t.id);
  else
    update public.hours_entries set voided_at = now(), voided_by = v_t.id, void_reason = 'attendance unmarked'
     where signup_id = g.id and kind = 'shift' and voided_at is null;
    update public.signups
       set review_status = case when p_present is false then 'absent' else 'pending' end,
           reviewed_by = v_t.id, reviewed_at = now()
     where id = g.id;
  end if;
  select * into g from public.signups where id = p_signup_id;
  return g;
end $$;

-- Teacher edits a student's hours directly; each edit is a ledger entry with a reason.
create function public.adjust_hours(p_person_id uuid, p_hours numeric, p_reason text)
returns public.hours_entries
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_row public.hours_entries;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.people where id = p_person_id and school_id = v_t.school_id and role = 'student') then
    raise exception 'person_not_found';
  end if;
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
  values (v_t.school_id, p_person_id, 'manual', p_hours, p_reason, v_t.id)
  returning * into v_row;
  return v_row;
end $$;

create function public.void_hours_entry(p_entry_id uuid, p_reason text) returns public.hours_entries
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_row public.hours_entries;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.hours_entries set voided_at = now(), voided_by = v_t.id, void_reason = p_reason
   where id = p_entry_id and school_id = v_t.school_id and voided_at is null
  returning * into v_row;
  if not found then raise exception 'entry_not_found'; end if;
  return v_row;
end $$;

-- Hours outside Gatsby: the student asks, a teacher approves or rejects.
create function public.request_hours(p_hours numeric, p_description text) returns public.hours_requests
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_row public.hours_requests;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  insert into public.hours_requests (school_id, person_id, hours, description)
  values (v_p.school_id, v_p.id, p_hours, p_description) returning * into v_row;
  return v_row;
end $$;

create function public.review_hours_request(p_request_id uuid, p_approve boolean, p_note text default null)
returns public.hours_requests
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_row public.hours_requests;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.hours_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = v_t.id, reviewed_at = now(), review_note = p_note
   where id = p_request_id and school_id = v_t.school_id and status = 'pending'
  returning * into v_row;
  if not found then raise exception 'request_not_found'; end if;
  if p_approve then
    insert into public.hours_entries (school_id, person_id, kind, hours, reason, request_id, created_by)
    values (v_row.school_id, v_row.person_id, 'request', v_row.hours, v_row.description, v_row.id, v_t.id);
  end if;
  return v_row;
end $$;
