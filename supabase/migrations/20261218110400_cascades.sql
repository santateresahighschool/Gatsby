-- Cascades: removal with a reason, honest waitlist promotion, disabled accounts,
-- moved shifts and clashes (pilot rules, part B). Depends on part A (schools.promotion_cutoff_minutes,
-- outbound_messages, canvas_pushes, _enqueue_shift_changed).

-- ---------- signups columns ----------

alter table public.signups
  add column removed_reason text,
  add column removed_by uuid references public.people (id),
  add column removed_at timestamptz,
  add column clash_flagged_at timestamptz;

-- Rows removed under the old rules had no reason; give them one before the check starts.
update public.signups set removed_reason = 'removed before reasons were required', removed_at = updated_at
 where state = 'removed' and removed_reason is null;

alter table public.signups
  add constraint signups_removed_has_reason check (state <> 'removed' or removed_reason is not null);

-- ---------- promotion ----------

-- Recount and promote under the shift row lock. Promotion stops promotion_cutoff_minutes
-- before the start, and while a door action holds it (gatsby.hold_promotion).
create or replace function public.refresh_shift(p_shift_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.shifts;
  sc public.schools;
  v_conf integer;
  v_wait integer;
  v_next uuid;
  v_hold boolean;
begin
  select * into s from public.shifts where id = p_shift_id for update;
  select * into sc from public.schools where id = s.school_id;
  v_hold := coalesce(current_setting('gatsby.hold_promotion', true), '') = 'on'
         or now() >= s.starts_at - make_interval(mins => sc.promotion_cutoff_minutes);
  loop
    select count(*) filter (where slot = 'confirmed'), count(*) filter (where slot = 'waitlist')
      into v_conf, v_wait
      from public.signups where shift_id = p_shift_id and state = 'active';
    exit when v_hold or v_conf >= s.capacity or v_wait = 0;
    select id into v_next from public.signups
     where shift_id = p_shift_id and state = 'active' and slot = 'waitlist' order by seq limit 1;
    update public.signups set slot = 'confirmed', promoted_at = now() where id = v_next;
  end loop;
  update public.shifts set confirmed_count = v_conf, waitlist_count = v_wait where id = p_shift_id;
end $$;

-- Student signs up. Idempotent on request id; confirmed only when there is room and nobody is waiting.
create or replace function public.sign_up(p_shift_id uuid, p_request_id uuid default gen_random_uuid())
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
  values (s.id, v_p.id,
          case when s.confirmed_count < s.capacity and s.waitlist_count = 0 then 'confirmed' else 'waitlist' end,
          p_request_id)
  returning * into v_row;
  return v_row;
end $$;

-- Teacher moves one waitlisted student into a spot by hand (also after the promotion cutoff).
create function public.promote_signup(p_signup_id uuid) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; v_shift uuid; s public.shifts; g public.signups; v_conf integer;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select g2.shift_id into v_shift from public.signups g2 join public.shifts s2 on s2.id = g2.shift_id
   where g2.id = p_signup_id and s2.school_id = v_t.school_id;
  if not found then raise exception 'signup_not_found'; end if;
  select * into s from public.shifts where id = v_shift for update;
  select * into g from public.signups where id = p_signup_id and state = 'active' for update;
  if not found then raise exception 'signup_not_found'; end if;
  if g.slot <> 'waitlist' then raise exception 'not_waitlisted'; end if;
  select count(*) into v_conf from public.signups where shift_id = s.id and state = 'active' and slot = 'confirmed';
  if v_conf >= s.capacity then raise exception 'shift_full'; end if;
  update public.signups set slot = 'confirmed', promoted_at = now() where id = g.id returning * into g;
  return g;
end $$;

-- ---------- add and remove ----------

-- Internal: add a student to a shift under the shift lock. Overlap is refused unless overridden with a reason.
create function public._add_signup(p_shift_id uuid, p_person_id uuid, p_actor uuid,
  p_override boolean, p_reason text)
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare s public.shifts; v_row public.signups;
begin
  select * into s from public.shifts
   where id = p_shift_id
     and (p_actor is null or school_id = (select school_id from public.people where id = p_actor))
   for update;
  if not found then raise exception 'shift_not_found'; end if;
  if not exists (select 1 from public.people
                  where id = p_person_id and school_id = s.school_id and role = 'student' and status = 'active') then
    raise exception 'person_not_found';
  end if;
  if p_override and length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  if exists (select 1 from public.signups where shift_id = s.id and person_id = p_person_id and state = 'active') then
    raise exception 'already_signed_up';
  end if;
  insert into public.signups (shift_id, person_id, slot, overlap_override_by, overlap_override_reason)
  values (s.id, p_person_id,
          case when s.confirmed_count < s.capacity and s.waitlist_count = 0 then 'confirmed' else 'waitlist' end,
          case when p_override then p_actor end, case when p_override then p_reason end)
  returning * into v_row;
  return v_row;
end $$;

create or replace function public.teacher_add_signup(p_shift_id uuid, p_person_id uuid,
  p_override boolean default false, p_reason text default null)
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare v_t public.people;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  return public._add_signup(p_shift_id, p_person_id, v_t.id, p_override, p_reason);
end $$;

-- Internal: remove an active signup with a reason and void every live hours entry tied to it.
-- Locks the shift first so the lock order matches sign_up.
create function public._remove_signup(p_signup_id uuid, p_reason text, p_actor uuid)
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare v_shift uuid; g public.signups;
begin
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  select shift_id into v_shift from public.signups where id = p_signup_id;
  if not found then raise exception 'signup_not_found'; end if;
  perform 1 from public.shifts where id = v_shift for update;
  select * into g from public.signups where id = p_signup_id and state = 'active' for update;
  if not found then raise exception 'signup_not_found'; end if;

  update public.signups
     set state = 'removed', removed_reason = trim(p_reason), removed_by = p_actor, removed_at = now(),
         clash_flagged_at = null
   where id = g.id returning * into g;
  update public.hours_entries
     set voided_at = now(), voided_by = p_actor, void_reason = 'signup removed: ' || trim(p_reason)
   where signup_id = g.id and voided_at is null;
  update public.outbound_messages set status = 'canceled'
   where signup_id = g.id and status = 'queued';
  return g;
end $$;

drop function public.remove_signup(uuid);
create function public.remove_signup(p_signup_id uuid, p_reason text) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare v_t public.people;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.signups g join public.shifts s on s.id = g.shift_id
                  where g.id = p_signup_id and s.school_id = v_t.school_id) then
    raise exception 'signup_not_found';
  end if;
  return public._remove_signup(p_signup_id, p_reason, v_t.id);
end $$;

-- ---------- disabled accounts ----------

-- A disabled student leaves every upcoming shift (spots go to the waitlist) and loses queued texts and
-- grade pushes. Past hours stay in the ledger. The refresh is explicit because the signups trigger
-- stands down at trigger depth 2.
create function public.people_disabled() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; v_shifts uuid[] := '{}';
begin
  for r in select g.id, g.shift_id from public.signups g join public.shifts s on s.id = g.shift_id
            where g.person_id = new.id and g.state = 'active' and s.starts_at > now()
            order by g.shift_id, g.id loop
    perform public._remove_signup(r.id, 'account disabled', null);
    v_shifts := v_shifts || r.shift_id;
  end loop;
  for r in select distinct x as shift_id from unnest(v_shifts) x loop
    perform public.refresh_shift(r.shift_id);
  end loop;
  update public.outbound_messages set status = 'canceled' where person_id = new.id and status = 'queued';
  update public.canvas_pushes set status = 'canceled', updated_at = now()
   where person_id = new.id and status in ('queued', 'sending');
  return null;
end $$;
create trigger people_disabled after update of status on public.people
  for each row when (new.status = 'disabled' and old.status is distinct from 'disabled')
  execute function public.people_disabled();

-- ---------- clashes and moved shifts ----------

-- Does this active signup overlap another active one of the same person, with neither overridden?
create function public._has_clash(p_signup_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.signups g
      join public.shifts gs on gs.id = g.shift_id
      join public.signups o on o.person_id = g.person_id and o.id <> g.id and o.state = 'active'
      join public.shifts os on os.id = o.shift_id
     where g.id = p_signup_id and g.state = 'active'
       and g.overlap_override_by is null and o.overlap_override_by is null
       and tstzrange(gs.starts_at, gs.ends_at) && tstzrange(os.starts_at, os.ends_at))
$$;

create function public._refresh_clash(p_signup_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.signups g
     set clash_flagged_at = case when public._has_clash(g.id) then coalesce(g.clash_flagged_at, now()) end
   where g.id = p_signup_id and g.state = 'active'
$$;

-- When a shift moves, flag students it now collides with and text everyone on it.
create function public.shifts_moved() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select distinct o.id from public.signups g
             join public.signups o on o.person_id = g.person_id and o.state = 'active'
            where g.shift_id = new.id and g.state = 'active' loop
    perform public._refresh_clash(r.id);
  end loop;
  if new.starts_at > now() then perform public._enqueue_shift_changed(new.id); end if;
  return null;
end $$;
create trigger shifts_moved after update of starts_at, ends_at on public.shifts
  for each row when ((old.starts_at, old.ends_at) is distinct from (new.starts_at, new.ends_at))
  execute function public.shifts_moved();

-- A new place is a change worth a text.
create function public.events_moved() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select id from public.shifts where event_id = new.id and starts_at > now() loop
    perform public._enqueue_shift_changed(r.id);
  end loop;
  return null;
end $$;
create trigger events_moved after update of location on public.events
  for each row when (old.location is distinct from new.location)
  execute function public.events_moved();

create view public.signup_clashes with (security_invoker = true) as
select a.person_id, p.full_name,
       a.id as signup_a, a.shift_id as shift_a, b.id as signup_b, b.shift_id as shift_b,
       least(a.clash_flagged_at, b.clash_flagged_at) as flagged_at
  from public.signups a
  join public.signups b on b.person_id = a.person_id and a.id < b.id
  join public.shifts sa on sa.id = a.shift_id
  join public.shifts sb on sb.id = b.shift_id
  join public.people p on p.id = a.person_id
 where a.state = 'active' and b.state = 'active'
   and a.overlap_override_by is null and b.overlap_override_by is null
   and tstzrange(sa.starts_at, sa.ends_at) && tstzrange(sb.starts_at, sb.ends_at);

-- Teacher accepts a clash with a recorded reason.
create function public.resolve_clash(p_signup_id uuid, p_reason text) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; g public.signups; r record;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  select g2.* into g from public.signups g2 join public.shifts s on s.id = g2.shift_id
   where g2.id = p_signup_id and s.school_id = v_t.school_id and g2.state = 'active';
  if not found then raise exception 'signup_not_found'; end if;
  if not public._has_clash(g.id) then raise exception 'not_clashing'; end if;
  update public.signups set overlap_override_by = v_t.id, overlap_override_reason = trim(p_reason)
   where id = g.id;
  for r in select id from public.signups where person_id = g.person_id and state = 'active' loop
    perform public._refresh_clash(r.id);
  end loop;
  select * into g from public.signups where id = p_signup_id;
  return g;
end $$;

-- ---------- grants ----------

grant select on public.signup_clashes to authenticated;
-- New functions are executable by everyone until revoked; only the grants below open them.
revoke all on function
  public._add_signup(uuid, uuid, uuid, boolean, text), public._remove_signup(uuid, text, uuid),
  public.promote_signup(uuid), public.remove_signup(uuid, text), public.resolve_clash(uuid, text),
  public.people_disabled(), public._has_clash(uuid), public._refresh_clash(uuid),
  public.shifts_moved(), public.events_moved()
  from public, anon, authenticated;

grant execute on function
  public.promote_signup(uuid), public.remove_signup(uuid, text), public.resolve_clash(uuid, text)
  to authenticated;
