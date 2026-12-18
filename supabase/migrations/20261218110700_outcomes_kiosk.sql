-- What a student sees after a shift, the "This is wrong" dispute, and a kiosk code that
-- the client can never derive (pilot rules, part B).

alter table public.hours_requests add column signup_id uuid references public.signups (id);
create unique index hours_requests_one_per_signup on public.hours_requests (signup_id) where signup_id is not null;

-- The caller's own shifts with what came of them. Runs with the view owner's rights, filtered to the
-- caller, so an archived event or a retired shift never hides a student's own history.
create view public.my_shift_outcomes as
select g.id as signup_id, s.id as shift_id, e.title, e.location, s.starts_at, s.ends_at, g.slot, g.review_status,
       case when c.hours is not null then 'credited'
            when g.review_status = 'absent' then 'absent'
            else 'waiting' end as outcome,
       coalesce(c.hours, 0)::numeric(8,2) as hours_credited,
       se.checked_in_at, se.checked_out_at,
       d.id as dispute_id, d.status as dispute_status,
       (s.starts_at <= now() and g.slot = 'confirmed' and c.hours is null and d.id is null) as can_dispute
  from public.signups g
  join public.shifts s on s.id = g.shift_id
  join public.events e on e.id = s.event_id
  left join public.sessions se on se.signup_id = g.id
  left join public.hours_requests d on d.signup_id = g.id
  left join lateral (
    select sum(h.hours) as hours from public.hours_entries h where h.signup_id = g.id and h.voided_at is null
  ) c on true
 where g.person_id = public.current_person_id() and g.state = 'active';
grant select on public.my_shift_outcomes to authenticated;

-- "This is wrong": the student asks for the hours they believe they earned, prefilled for a teacher to decide.
create function public.dispute_signup(p_signup_id uuid, p_note text default null)
returns public.hours_requests
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people; g public.signups; s public.shifts; ev public.events; sc public.schools; se public.sessions;
  v_hours numeric(6,2); v_note text := left(btrim(coalesce(p_note, '')), 300); v_row public.hours_requests;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  select * into g from public.signups where id = p_signup_id and person_id = v_p.id and state = 'active';
  if not found then raise exception 'signup_not_found'; end if;
  if g.slot <> 'confirmed' then raise exception 'waitlisted_cannot_attend'; end if;
  select * into s from public.shifts where id = g.shift_id;
  if now() < s.starts_at then raise exception 'shift_not_started'; end if;
  if exists (select 1 from public.hours_entries where signup_id = g.id and voided_at is null) then
    raise exception 'already_credited';
  end if;
  if exists (select 1 from public.hours_requests where signup_id = g.id) then raise exception 'already_disputed'; end if;

  select * into ev from public.events where id = s.event_id;
  select * into sc from public.schools where id = s.school_id;
  select * into se from public.sessions where signup_id = g.id;
  if ev.credit_rule = 'fixed' then
    v_hours := ev.fixed_hours;
  elsif se.id is null then
    v_hours := round(extract(epoch from s.ends_at - s.starts_at) / 3600.0, 2);
  else
    v_hours := round(extract(epoch from
      least(coalesce(se.checked_out_at, s.ends_at), s.ends_at) - greatest(se.checked_in_at, s.starts_at)
    ) / 3600.0, 2);
    if v_hours <= 0 then v_hours := round(extract(epoch from s.ends_at - s.starts_at) / 3600.0, 2); end if;
  end if;

  begin
    insert into public.hours_requests (school_id, person_id, hours, description, signup_id)
    values (s.school_id, v_p.id, v_hours,
            'This is wrong: ' || ev.title || ' on ' || to_char(s.starts_at at time zone sc.timezone, 'Dy Mon FMDD')
              || case when v_note <> '' then ' - ' || v_note else '' end,
            g.id)
    returning * into v_row;
  exception when unique_violation then
    raise exception 'already_disputed';
  end;
  return v_row;
end $$;

-- Approving a dispute credits the ledger against the signup and marks the student present.
create or replace function public.review_hours_request(p_request_id uuid, p_approve boolean, p_note text default null)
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
    insert into public.hours_entries (school_id, person_id, kind, hours, reason, request_id, signup_id, created_by)
    values (v_row.school_id, v_row.person_id, 'request', v_row.hours, v_row.description, v_row.id,
            v_row.signup_id, v_t.id);
    if v_row.signup_id is not null then
      update public.signups set review_status = 'present', reviewed_by = v_t.id, reviewed_at = now()
       where id = v_row.signup_id and slot = 'confirmed' and state = 'active';
    end if;
  end if;
  return v_row;
end $$;

-- ---------- kiosk ----------

-- The code a kiosk shows. The client displays it, counts down from seconds_left, refetches at zero
-- and never derives a code itself (the secret is not readable by any client).
drop function public.kiosk_code(uuid);
create function public.kiosk_code(p_shift_id uuid)
returns table (code text, expires_at timestamptz, seconds_left integer, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_secret text; v_w bigint := floor(extract(epoch from now()) / 30); v_exp timestamptz;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select ss.kiosk_secret into v_secret from public.shift_secrets ss join public.shifts s on s.id = ss.shift_id
   where ss.shift_id = p_shift_id and s.school_id = public.current_school_id();
  if not found then raise exception 'shift_not_found'; end if;
  v_exp := to_timestamp((v_w + 1) * 30);
  return query select public._code_for(v_secret, v_w), v_exp,
                      greatest(0, ceil(extract(epoch from v_exp - now())))::integer, now();
end $$;

create function public.poster_code(p_shift_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select ss.poster_code into v_code from public.shift_secrets ss join public.shifts s on s.id = ss.shift_id
   where ss.shift_id = p_shift_id and s.school_id = public.current_school_id();
  if not found then raise exception 'shift_not_found'; end if;
  return v_code;
end $$;

revoke select on public.shift_secrets from authenticated;

-- New functions are executable by everyone until revoked; only the grants below open them.
revoke all on function
  public.dispute_signup(uuid, text), public.kiosk_code(uuid), public.poster_code(uuid)
  from public, anon, authenticated;

grant execute on function
  public.dispute_signup(uuid, text), public.kiosk_code(uuid), public.poster_code(uuid)
  to authenticated;
