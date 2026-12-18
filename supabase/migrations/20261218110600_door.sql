-- The door: officers (trusted students) and teachers run check-in on the day of a shift.
-- Every change an officer makes is logged for a teacher to review (pilot rules, part B).

alter table public.people
  add column is_officer boolean not null default false,
  add column officer_since timestamptz,
  add column officer_by uuid references public.people (id);

create function public.is_officer() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_officer and role = 'student' and status = 'active'
                   from public.people where auth_user_id = auth.uid()), false)
$$;

create function public.set_officer(p_person_id uuid, p_on boolean) returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_row public.people;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.people
     set is_officer = coalesce(p_on, false),
         officer_since = case when p_on then coalesce(officer_since, now()) end,
         officer_by = case when p_on then v_t.id end
   where id = p_person_id and school_id = v_t.school_id and role = 'student' and status = 'active'
  returning * into v_row;
  if not found then raise exception 'person_not_found'; end if;
  return v_row;
end $$;

create table public.officer_actions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  actor_id uuid not null references public.people (id),
  action text not null check (action in ('check_in', 'walk_in', 'give_spot')),
  shift_id uuid not null references public.shifts (id),
  signup_id uuid references public.signups (id),
  person_id uuid references public.people (id),
  detail jsonb not null default '{}',
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.people (id),
  reviewed_at timestamptz
);
create index officer_actions_school on public.officer_actions (school_id, created_at desc);
create index officer_actions_unreviewed on public.officer_actions (school_id) where reviewed_at is null;

alter table public.officer_actions enable row level security;
grant select on public.officer_actions to authenticated;
create policy officer_actions_read on public.officer_actions for select to authenticated
  using (actor_id = public.current_person_id()
         or (public.is_teacher() and school_id = public.current_school_id()));

create function public.review_officer_actions(p_ids uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_n integer;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.officer_actions set reviewed_by = v_t.id, reviewed_at = now()
   where id = any (p_ids) and school_id = v_t.school_id and reviewed_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ---------- internals ----------

-- Who is at the door: an active teacher or officer, on a shift of their school that is not archived and is today.
create function public._door_actor(p_shift_id uuid) returns public.people
language plpgsql stable security definer set search_path = '' as $$
declare v_p public.people; s public.shifts; sc public.schools;
begin
  select * into v_p from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found or not (v_p.role = 'teacher' or (v_p.role = 'student' and v_p.is_officer)) then
    raise exception 'not_an_officer';
  end if;
  select s2.* into s from public.shifts s2 join public.events e on e.id = s2.event_id
   where s2.id = p_shift_id and s2.school_id = v_p.school_id and e.archived_at is null;
  if not found then raise exception 'shift_not_found'; end if;
  select * into sc from public.schools where id = s.school_id;
  if (s.starts_at at time zone sc.timezone)::date <> (now() at time zone sc.timezone)::date then
    raise exception 'shift_not_today';
  end if;
  return v_p;
end $$;

create function public._door_log(p_actor public.people, p_action text, p_shift uuid, p_signup uuid,
  p_person uuid, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.officer_actions (school_id, actor_id, action, shift_id, signup_id, person_id, detail,
                                      reviewed_by, reviewed_at)
  values (p_actor.school_id, p_actor.id, p_action, p_shift, p_signup, p_person, p_detail,
          case when p_actor.role = 'teacher' then p_actor.id end,
          case when p_actor.role = 'teacher' then now() end)
$$;

-- ---------- reads ----------

create function public.door_roster(p_shift_id uuid)
returns table (signup_id uuid, person_id uuid, full_name text, grade smallint, slot text,
               review_status text, checked_in_at timestamptz, checked_out_at timestamptz, needs_attention boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public._door_actor(p_shift_id);
  return query
  select g.id, p.id, p.full_name, p.grade, g.slot, g.review_status,
         se.checked_in_at, se.checked_out_at, coalesce(se.needs_attention, false)
    from public.signups g
    join public.people p on p.id = g.person_id
    left join public.sessions se on se.signup_id = g.id
   where g.shift_id = p_shift_id and g.state = 'active'
   order by (g.slot = 'confirmed') desc, p.full_name;
end $$;

-- Whole-roster name search, so a walk-in can be found even when not signed up.
create function public.door_search(p_shift_id uuid, p_query text)
returns table (person_id uuid, full_name text, grade smallint, signup_id uuid, slot text,
               checked_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_a public.people; v_q text := btrim(coalesce(p_query, ''));
begin
  v_a := public._door_actor(p_shift_id);
  if length(v_q) < 2 then return; end if;
  v_q := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');
  return query
  select p.id, p.full_name, p.grade, g.id, g.slot, se.checked_in_at
    from public.people p
    left join public.signups g on g.person_id = p.id and g.shift_id = p_shift_id and g.state = 'active'
    left join public.sessions se on se.signup_id = g.id
   where p.school_id = v_a.school_id and p.role = 'student' and p.status = 'active'
     and p.full_name ilike '%' || v_q || '%'
   order by p.full_name
   limit 20;
end $$;

-- ---------- door actions ----------

create function public.door_check_in(p_shift_id uuid, p_person_id uuid) returns public.sessions
language plpgsql security definer set search_path = '' as $$
declare
  v_a public.people; s public.shifts; sc public.schools; g public.signups; v_row public.sessions;
begin
  v_a := public._door_actor(p_shift_id);
  select * into s from public.shifts where id = p_shift_id for update;
  select * into sc from public.schools where id = s.school_id;
  if now() < s.starts_at - make_interval(mins => sc.checkin_opens_minutes) or now() > s.ends_at then
    raise exception 'outside_window';
  end if;
  if not exists (select 1 from public.people where id = p_person_id and school_id = s.school_id
                    and role = 'student' and status = 'active') then
    raise exception 'person_not_found';
  end if;
  select * into g from public.signups where shift_id = s.id and person_id = p_person_id and state = 'active';
  if not found then raise exception 'not_signed_up'; end if;
  if g.slot = 'waitlist' then raise exception 'waitlisted_cannot_attend'; end if;
  if exists (select 1 from public.sessions where signup_id = g.id) then raise exception 'already_checked_in'; end if;

  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method)
  values (g.id, s.id, p_person_id, now(), 'officer')
  returning * into v_row;
  perform public._door_log(v_a, 'check_in', s.id, g.id, p_person_id);
  return v_row;
end $$;

create function public.door_add_walk_in(p_shift_id uuid, p_person_id uuid) returns public.sessions
language plpgsql security definer set search_path = '' as $$
declare
  v_a public.people; s public.shifts; sc public.schools; g public.signups; v_row public.sessions; v_conf integer;
begin
  v_a := public._door_actor(p_shift_id);
  select * into s from public.shifts where id = p_shift_id for update;
  select * into sc from public.schools where id = s.school_id;
  if now() < s.starts_at - make_interval(mins => sc.checkin_opens_minutes) or now() > s.ends_at then
    raise exception 'outside_window';
  end if;
  if not exists (select 1 from public.people where id = p_person_id and school_id = s.school_id
                    and role = 'student' and status = 'active') then
    raise exception 'person_not_found';
  end if;
  if exists (select 1 from public.signups where shift_id = s.id and person_id = p_person_id and state = 'active') then
    raise exception 'already_signed_up';
  end if;
  select count(*) into v_conf from public.signups where shift_id = s.id and state = 'active' and slot = 'confirmed';
  if v_conf >= s.capacity then raise exception 'shift_full'; end if;

  insert into public.signups (shift_id, person_id, slot) values (s.id, p_person_id, 'confirmed')
  returning * into g;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method, attention_reasons)
  values (g.id, s.id, p_person_id, now(), 'officer', array['walk_in'])
  returning * into v_row;
  perform public._door_log(v_a, 'walk_in', s.id, g.id, p_person_id);
  return v_row;
end $$;

-- A no-show's spot goes to a named waitlisted student, past the promotion cutoff and out of line on purpose.
create function public.door_give_spot(p_from_signup_id uuid, p_to_signup_id uuid) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_a public.people; f public.signups; t public.signups; s public.shifts;
begin
  select * into f from public.signups where id = p_from_signup_id;
  if not found then raise exception 'signup_not_found'; end if;
  v_a := public._door_actor(f.shift_id);
  select * into s from public.shifts where id = f.shift_id for update;
  select * into f from public.signups where id = p_from_signup_id for update;
  if f.state <> 'active' or f.slot <> 'confirmed' then raise exception 'signup_not_found'; end if;
  if now() < s.starts_at then raise exception 'shift_not_started'; end if;
  if exists (select 1 from public.sessions where signup_id = f.id) then raise exception 'already_checked_in'; end if;
  select * into t from public.signups
   where id = p_to_signup_id and shift_id = f.shift_id and state = 'active' and slot = 'waitlist' for update;
  if not found then raise exception 'not_waitlisted'; end if;

  perform set_config('gatsby.hold_promotion', 'on', true);
  perform public._remove_signup(f.id, 'no-show, spot given at the door', v_a.id);
  update public.signups set slot = 'confirmed', promoted_at = now() where id = t.id returning * into t;
  perform set_config('gatsby.hold_promotion', 'off', true);
  perform public.refresh_shift(s.id);
  perform public._door_log(v_a, 'give_spot', s.id, f.id, f.person_id,
    jsonb_build_object('to_signup_id', t.id, 'to_person_id', t.person_id));
  return t;
end $$;

-- New functions are executable by everyone until revoked; only the grants below open them.
revoke all on function
  public.is_officer(), public.set_officer(uuid, boolean), public.review_officer_actions(uuid[]),
  public._door_actor(uuid), public._door_log(public.people, text, uuid, uuid, uuid, jsonb),
  public.door_roster(uuid), public.door_search(uuid, text), public.door_check_in(uuid, uuid),
  public.door_add_walk_in(uuid, uuid), public.door_give_spot(uuid, uuid)
  from public, anon, authenticated;

grant execute on function
  public.is_officer(), public.set_officer(uuid, boolean), public.review_officer_actions(uuid[]),
  public.door_roster(uuid), public.door_search(uuid, text), public.door_check_in(uuid, uuid),
  public.door_add_walk_in(uuid, uuid), public.door_give_spot(uuid, uuid)
  to authenticated;
