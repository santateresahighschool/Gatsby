-- Honest review: sessions that deserve a second look are flagged and cleared by review.

alter table public.sessions
  add column attention_reasons text[] not null default '{}',
  add column attention_cleared_at timestamptz,
  add column attention_cleared_by uuid references public.people (id),
  add column needs_attention boolean generated always as
    (cardinality(attention_reasons) > 0 and attention_cleared_at is null) stored;

alter table public.sessions drop constraint sessions_method_check;
alter table public.sessions add constraint sessions_method_check
  check (method in ('kiosk_code', 'poster_code', 'kiosk', 'teacher', 'officer'));

-- Backfill, then clear whatever a teacher has already reviewed.
update public.sessions
   set attention_reasons = array_remove(array[
         case when method = 'poster_code' then 'poster_code' end,
         case when auto_closed then 'auto_closed' end], null);
update public.sessions se
   set attention_cleared_at = now(), attention_cleared_by = g.reviewed_by
  from public.signups g
 where g.id = se.signup_id and g.review_status <> 'pending'
   and cardinality(se.attention_reasons) > 0;

create function public.sessions_flag() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.method = 'poster_code' and not 'poster_code' = any (new.attention_reasons) then
      new.attention_reasons := array_append(new.attention_reasons, 'poster_code');
    end if;
    if new.auto_closed and not 'auto_closed' = any (new.attention_reasons) then
      new.attention_reasons := array_append(new.attention_reasons, 'auto_closed');
    end if;
  elsif new.auto_closed and not old.auto_closed then
    if not 'auto_closed' = any (new.attention_reasons) then
      new.attention_reasons := array_append(new.attention_reasons, 'auto_closed');
    end if;
    new.attention_cleared_at := null;
    new.attention_cleared_by := null;
  elsif old.auto_closed and not new.auto_closed then
    new.attention_cleared_at := coalesce(new.attention_cleared_at, now());
  end if;
  return new;
end $$;
create trigger sessions_flag before insert or update on public.sessions
  for each row execute function public.sessions_flag();

create function public._clear_attention(p_signup_id uuid, p_actor uuid) returns void
language sql security definer set search_path = '' as $$
  update public.sessions set attention_cleared_at = now(), attention_cleared_by = p_actor
   where signup_id = p_signup_id and cardinality(attention_reasons) > 0 and attention_cleared_at is null
$$;

-- Review without auth, for teachers' bulk tools and the door.
create function public._review_signup(p_signup_id uuid, p_present boolean, p_actor uuid)
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  g public.signups; s public.shifts;
begin
  select * into g from public.signups where id = p_signup_id;
  if not found then raise exception 'signup_not_found'; end if;
  select * into s from public.shifts where id = g.shift_id;

  if p_present is true then
    if g.slot <> 'confirmed' or g.state <> 'active' then raise exception 'waitlisted_cannot_attend'; end if;
    if now() < s.starts_at then raise exception 'shift_not_started'; end if;
    insert into public.sessions as t (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method)
    values (g.id, g.shift_id, g.person_id, s.starts_at, least(now(), s.ends_at), 'teacher')
    on conflict (signup_id) do update
      set checked_out_at = coalesce(t.checked_out_at, least(now(), s.ends_at));
    perform public._credit_signup(g.id, p_actor);
  else
    update public.hours_entries set voided_at = now(), voided_by = p_actor, void_reason = 'attendance unmarked'
     where signup_id = g.id and kind = 'shift' and voided_at is null;
    update public.signups
       set review_status = case when p_present is false then 'absent' else 'pending' end,
           reviewed_by = p_actor, reviewed_at = now()
     where id = g.id;
    if p_present is false then perform public._clear_attention(g.id, p_actor); end if;
  end if;
  select * into g from public.signups where id = p_signup_id;
  return g;
end $$;

create or replace function public.review_signup(p_signup_id uuid, p_present boolean) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare v_t public.people;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.signups g join public.shifts s on s.id = g.shift_id
                  where g.id = p_signup_id and s.school_id = v_t.school_id) then
    raise exception 'signup_not_found';
  end if;
  return public._review_signup(p_signup_id, p_present, v_t.id);
end $$;

create or replace function public._credit_signup(p_signup_id uuid, p_actor uuid) returns numeric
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
   where signup_id = g.id and voided_at is null;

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
  perform public._clear_attention(g.id, p_actor);
  return coalesce(v_hours, 0);
end $$;

create or replace function public.teacher_set_session(p_signup_id uuid, p_in timestamptz, p_out timestamptz,
  p_method text default 'teacher')
returns public.sessions
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_row public.sessions;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if p_method not in ('teacher', 'kiosk') then raise exception 'bad_method'; end if;
  if not exists (select 1 from public.signups g join public.shifts s on s.id = g.shift_id
                  where g.id = p_signup_id and s.school_id = v_t.school_id) then
    raise exception 'signup_not_found';
  end if;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method)
  values (p_signup_id, gen_random_uuid(), gen_random_uuid(), p_in, p_out, p_method)
  on conflict (signup_id) do update
    set checked_in_at = excluded.checked_in_at, checked_out_at = excluded.checked_out_at, auto_closed = false,
        attention_cleared_at = now(), attention_cleared_by = v_t.id
  returning * into v_row;
  return v_row;
end $$;

revoke all on function public.sessions_flag(), public._clear_attention(uuid, uuid),
  public._review_signup(uuid, boolean, uuid) from public, anon, authenticated;
