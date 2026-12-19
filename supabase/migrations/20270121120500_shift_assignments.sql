-- Run lane (onb3 ask D): an admin assigns people to a shift, and each person answers Yes, No or Maybe, in the app now
-- and by text reply later. Yes signs the person up through the same door every signup uses, so capacity, overlap and
-- audience stay Postgres's call. Additive only: one table, one trigger, five functions.

create table if not exists public.shift_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  shift_id uuid not null references public.shifts (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  assigned_by uuid references public.people (id) on delete set null,
  answer text not null default 'pending' check (answer in ('pending', 'yes', 'no', 'maybe')),
  answered_at timestamptz,
  answered_via text check (answered_via in ('app', 'text')),
  created_at timestamptz not null default now(),
  unique (shift_id, person_id)
);
create index if not exists shift_assignments_person on public.shift_assignments (person_id) where answer in ('pending', 'maybe');
create index if not exists shift_assignments_school on public.shift_assignments (school_id);

alter table public.shift_assignments enable row level security;
revoke all on public.shift_assignments from anon, authenticated;
grant select on public.shift_assignments to authenticated;
drop policy if exists shift_assignments_read on public.shift_assignments;
create policy shift_assignments_read on public.shift_assignments for select to authenticated
  using (person_id = (select public.current_person_id())
         or (school_id = (select public.current_school_id()) and (select public.is_teacher())));

-- May the caller assign people to this shift? Admins, or a plan grant that covers the shift's event.
create or replace function public._can_assign(p_shift public.shifts) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_shift.school_id = public.current_school_id() and (public.is_teacher() or public.can('plan', p_shift.event_id))
$$;

-- Assign people to a shift. People already assigned, inactive people, and students on a staff shift are skipped, each with a reason.
create or replace function public.assign_to_shift(p_shift_id uuid, p_person_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.shifts; v_me public.people; pid uuid; v_role text; v_added uuid[] := '{}'; v_skipped jsonb := '[]'; v_id uuid;
begin
  select * into v_me from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then raise exception 'not_allowed'; end if;
  select * into s from public.shifts where id = p_shift_id;
  if not found or not public._can_assign(s) then raise exception 'not_allowed'; end if;
  if s.cancelled_at is not null then raise exception 'shift_cancelled'; end if;
  if coalesce(cardinality(p_person_ids), 0) = 0 then raise exception 'no_people'; end if;
  if cardinality(p_person_ids) > 200 then raise exception 'too_many_people'; end if;
  foreach pid in array p_person_ids loop
    select role into v_role from public.people where id = pid and school_id = s.school_id and status = 'active';
    if not found then v_skipped := v_skipped || jsonb_build_array(jsonb_build_object('id', pid, 'reason', 'person_not_found')); continue; end if;
    if v_role = 'student' and s.audience = 'staff' then v_skipped := v_skipped || jsonb_build_array(jsonb_build_object('id', pid, 'reason', 'wrong_audience')); continue; end if;
    -- Someone already on the shift has answered Yes by being there.
    insert into public.shift_assignments (school_id, shift_id, person_id, assigned_by, answer, answered_at, answered_via)
    select s.school_id, s.id, pid, v_me.id,
           case when ex then 'yes' else 'pending' end, case when ex then now() end, case when ex then 'app' end
      from (select exists (select 1 from public.signups g where g.shift_id = s.id and g.person_id = pid and g.state = 'active') as ex) x
    on conflict (shift_id, person_id) do nothing returning id into v_id;
    if v_id is null then v_skipped := v_skipped || jsonb_build_array(jsonb_build_object('id', pid, 'reason', 'already_assigned'));
    else v_added := v_added || v_id; end if;
    v_id := null;
  end loop;
  return jsonb_build_object('added', to_jsonb(v_added), 'skipped', v_skipped);
end $$;

-- Undo of an assignment, and the admin's "never mind". The signup a Yes made stays: that is the person's own place now.
create or replace function public.unassign_from_shift(p_assignment_ids uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  with gone as (
    delete from public.shift_assignments a using public.shifts s
     where a.id = any (p_assignment_ids) and s.id = a.shift_id and public._can_assign(s)
    returning a.id)
  select count(*) into n from gone;
  return n;
end $$;

-- A person's own answer. Yes signs them up (waitlist if the shift is full). No or Maybe after a Yes drops that signup while the shift has not started.
-- The core takes the person, so the app (signed in) and a texted reply (service role, matched by phone) share one set of rules.
create or replace function public._answer_assignment(p_person_id uuid, p_assignment_id uuid, p_answer text, p_via text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.shift_assignments; s public.shifts; g public.signups; v_slot text;
begin
  if p_answer not in ('yes', 'no', 'maybe') or p_via not in ('app', 'text') then raise exception 'bad_answer'; end if;
  select * into a from public.shift_assignments where id = p_assignment_id and person_id = p_person_id for update;
  if not found then raise exception 'assignment_not_found'; end if;
  select * into s from public.shifts where id = a.shift_id;
  if s.cancelled_at is not null then raise exception 'shift_cancelled'; end if;
  if now() >= s.ends_at then raise exception 'shift_started'; end if;
  perform set_config('gatsby.answering', '1', true);
  if p_answer = 'yes' then
    begin
      select slot into v_slot from public._add_signup(a.shift_id, p_person_id, p_person_id, false, null);
    exception when others then
      if sqlerrm <> 'already_signed_up' then raise; end if;
      select slot into v_slot from public.signups where shift_id = a.shift_id and person_id = p_person_id and state = 'active';
    end;
  else
    select * into g from public.signups where shift_id = a.shift_id and person_id = p_person_id and state = 'active';
    if found then
      if now() >= s.starts_at then raise exception 'shift_started'; end if;
      update public.signups set state = 'cancelled' where id = g.id;
    end if;
  end if;
  update public.shift_assignments set answer = p_answer, answered_at = now(), answered_via = p_via
   where id = a.id returning * into a;
  perform set_config('gatsby.answering', '', true);
  return jsonb_build_object('answer', a.answer, 'slot', v_slot);
end $$;

create or replace function public.answer_assignment(p_assignment_id uuid, p_answer text, p_via text default 'app') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then raise exception 'not_allowed'; end if;
  return public._answer_assignment(v_id, p_assignment_id, p_answer, p_via);
end $$;

-- Signing up or dropping on one's own keeps the assignment honest: a signup answers Yes, a drop answers No.
create or replace function public._assignment_follows_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('gatsby.answering', true), '') = '1' then return new; end if;
  if new.state = 'active' then
    update public.shift_assignments set answer = 'yes', answered_at = now(), answered_via = 'app'
     where shift_id = new.shift_id and person_id = new.person_id and answer <> 'yes';
  elsif tg_op = 'UPDATE' and old.state = 'active' and new.state = 'cancelled' then
    update public.shift_assignments set answer = 'no', answered_at = now(), answered_via = 'app'
     where shift_id = new.shift_id and person_id = new.person_id and answer = 'yes';
  end if;
  return new;
end $$;
drop trigger if exists signups_assignment_follow on public.signups;
create trigger signups_assignment_follow after insert or update of state on public.signups
  for each row execute function public._assignment_follows_signup();

-- The admin's view of one shift: who was asked and what they said, the unanswered first.
create or replace function public.shift_assignment_list(p_shift_id uuid)
returns table (id uuid, person_id uuid, name text, role text, grade integer, answer text, answered_at timestamptz, answered_via text)
language plpgsql stable security definer set search_path = '' as $$
declare s public.shifts;
begin
  select * into s from public.shifts where shifts.id = p_shift_id;
  if not found or not public._can_assign(s) then raise exception 'not_allowed'; end if;
  return query
    select a.id, a.person_id, p.full_name, p.role, p.grade::integer, a.answer, a.answered_at, a.answered_via
      from public.shift_assignments a join public.people p on p.id = a.person_id
     where a.shift_id = p_shift_id
     order by (a.answer = 'pending') desc, (a.answer = 'maybe') desc, p.full_name;
end $$;

-- Who can be asked: every active person the shift's audience allows, with any answer already on file.
create or replace function public.assignable_people(p_shift_id uuid)
returns table (person_id uuid, name text, role text, grade integer, answer text)
language plpgsql stable security definer set search_path = '' as $$
declare s public.shifts;
begin
  select * into s from public.shifts where shifts.id = p_shift_id;
  if not found or not public._can_assign(s) then raise exception 'not_allowed'; end if;
  return query
    select p.id, p.full_name, p.role, p.grade::integer, a.answer
      from public.people p
      left join public.shift_assignments a on a.shift_id = s.id and a.person_id = p.id
     where p.school_id = s.school_id and p.status = 'active' and not (p.role = 'student' and s.audience = 'staff')
     order by p.role desc, p.full_name
     limit 1500;
end $$;

-- What was asked of me: assignments for shifts that have not ended and that I have not said Yes to (a No stays so it can be changed).
create or replace function public.my_assignments()
returns table (id uuid, shift_id uuid, title text, location text, starts_at timestamptz, ends_at timestamptz, answer text, assigned_by text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.shift_id, ev.title, coalesce(s.location, ev.location), s.starts_at, s.ends_at, a.answer,
         split_part(coalesce(ab.full_name, ''), ' ', 1)
    from public.shift_assignments a
    join public.shifts s on s.id = a.shift_id and s.cancelled_at is null and s.ends_at > now()
    join public.events ev on ev.id = s.event_id
    left join public.people ab on ab.id = a.assigned_by
   where a.person_id = public.current_person_id() and a.answer in ('pending', 'maybe', 'no')
   order by s.starts_at
$$;

revoke all on function public.assign_to_shift(uuid, uuid[]), public.unassign_from_shift(uuid[]),
  public.answer_assignment(uuid, text, text), public.shift_assignment_list(uuid), public.assignable_people(uuid),
  public.my_assignments(), public._can_assign(public.shifts), public._assignment_follows_signup(),
  public._answer_assignment(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.assign_to_shift(uuid, uuid[]), public.unassign_from_shift(uuid[]),
  public.answer_assignment(uuid, text, text), public.shift_assignment_list(uuid), public.assignable_people(uuid),
  public.my_assignments() to authenticated;
