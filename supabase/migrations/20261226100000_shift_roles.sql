-- Shift model v2 (ADR 0026): roles, audience, pay, series, templates, grants of hours and cancellation as batches.
-- Written to run before or after access-core adds people.role = 'staff': no constraint here names that value.
-- Never touches an existing migration; every constraint extension lives in this file.

-- ---------- constraint helpers (rebuild from pg_constraint so kinds added elsewhere survive) ----------

create or replace function pg_temp.extend_kinds(p_table regclass, p_col text, p_add text[]) returns void
language plpgsql as $$
declare c record; v text[];
begin
  -- Only pure kind-list checks: the whole definition is `CHECK ((<col> = ANY (ARRAY[...])))`. Anything else that mentions the
  -- column (hours_entries_kind_link ties kind to signup_id / request_id) is left alone, so a second run cannot flatten it.
  for c in select conname, pg_get_constraintdef(oid) as d from pg_constraint
            where conrelid = p_table and contype = 'c'
              and pg_get_constraintdef(oid) ~ ('^CHECK \(+' || p_col || ' = ANY \(+ARRAY\[[^\]]*\]\)+(::text\[\])?\)*$') loop
    select array_agg(distinct x) into v from unnest(array_cat(
      (select array_agg(m[1]) from regexp_matches(c.d, '''([a-z_0-9]+)''::text', 'g') m), p_add)) x;
    execute format('alter table %s drop constraint %I', p_table, c.conname);
    execute format('alter table %s add constraint %I check (%I = any (%L::text[]))', p_table, c.conname, p_col, v);
  end loop;
end $$;

select pg_temp.extend_kinds('public.batches', 'kind', array['close_shift', 'retro', 'cancel_shift', 'claim_offer', 'create_night']);
select pg_temp.extend_kinds('public.outbound_messages', 'kind', array['open_role', 'checkout_ack', 'offer_claimed', 'shift_cancelled']);
select pg_temp.extend_kinds('public.hours_entries', 'kind', array['stipend', 'retro']);

do $$
declare d text;
begin
  select pg_get_constraintdef(oid) into d from pg_constraint
   where conrelid = 'public.hours_entries'::regclass and conname = 'hours_entries_kind_link';
  if d is not null and d not like '%stipend%' then
    alter table public.hours_entries drop constraint hours_entries_kind_link;
    execute 'alter table public.hours_entries add constraint hours_entries_kind_link '
      || replace(d, '(kind = ''manual''::text)', '(kind = ANY (ARRAY[''manual''::text, ''stipend''::text, ''retro''::text]))');
  end if;
end $$;

-- ---------- columns ----------

alter table public.shifts
  add column if not exists role_name text check (role_name is null or length(trim(role_name)) > 0),
  add column if not exists audience text not null default 'students' check (audience in ('students', 'staff', 'both')),
  add column if not exists pay text not null default 'unpaid' check (pay in ('unpaid', 'paid')),
  add column if not exists account_code text,
  add column if not exists position smallint not null default 0,
  add column if not exists fixed_hours numeric(4,2) check (fixed_hours is null or fixed_hours > 0),
  add column if not exists closed_at timestamptz,
  add column if not exists closed_by uuid references public.people (id),
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancel_reason text;
alter table public.shifts drop constraint if exists shifts_cancel_has_reason;
alter table public.shifts add constraint shifts_cancel_has_reason
  check ((cancelled_at is null) = (cancel_reason is null));
alter table public.shifts drop constraint if exists shifts_closed_has_actor;
alter table public.shifts add constraint shifts_closed_has_actor
  check ((closed_at is null) = (closed_by is null));
grant insert (role_name, audience, pay, account_code, position, fixed_hours),
      update (role_name, audience, pay, account_code, position, fixed_hours)
  on public.shifts to authenticated;

alter table public.signups add column if not exists note text check (note is null or length(note) <= 60);

alter table public.hours_entries
  add column if not exists pay text not null default 'unpaid' check (pay in ('unpaid', 'paid')),
  add column if not exists account_code text;

alter table public.schools
  add column if not exists minimum_days date[] not null default '{}',
  add column if not exists minimum_day_end time;
grant update (minimum_days, minimum_day_end) on public.schools to authenticated;

-- ---------- staff-only data stays out of students' reach ----------
-- shifts_read: everyone in the school sees published shifts, but a student never sees an audience='staff' shift.
-- (Non-students include teachers, admins and staff; is_teacher() stays the only teacher test.)
drop policy if exists shifts_read on public.shifts;
create policy shifts_read on public.shifts for select to authenticated
  using (school_id = public.current_school_id()
         and (public.is_teacher()
              or ((publish_at is null or publish_at <= now())
                  and (audience <> 'staff'
                       or exists (select 1 from public.people p where p.auth_user_id = auth.uid() and p.role <> 'student')))));

-- account_code is readable by nobody through the tables: the select grant is per column and leaves it out.
-- Teachers read it through shift_account_codes() / hours_account_codes() (security definer, teacher only).
-- A column added to shifts or hours_entries later needs its own `grant select (col)` for the app to read it.
do $$
declare v_cols text;
begin
  revoke select on public.shifts from authenticated;
  select string_agg(quote_ident(attname), ', ' order by attnum) into v_cols
    from pg_attribute where attrelid = 'public.shifts'::regclass and attnum > 0 and not attisdropped and attname <> 'account_code';
  execute 'grant select (' || v_cols || ') on public.shifts to authenticated';

  revoke select on public.hours_entries from authenticated;
  select string_agg(quote_ident(attname), ', ' order by attnum) into v_cols
    from pg_attribute where attrelid = 'public.hours_entries'::regclass and attnum > 0 and not attisdropped and attname <> 'account_code';
  execute 'grant select (' || v_cols || ') on public.hours_entries to authenticated';
end $$;

create or replace function public.shift_account_codes() returns table (shift_id uuid, account_code text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  return query select s.id, s.account_code from public.shifts s
   where s.school_id = public.current_school_id() and s.account_code is not null;
end $$;

create or replace function public.hours_account_codes(p_person_id uuid default null) returns table (entry_id uuid, account_code text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  return query select h.id, h.account_code from public.hours_entries h
   where h.school_id = public.current_school_id() and h.account_code is not null
     and (p_person_id is null or h.person_id = p_person_id);
end $$;

-- ---------- templates ----------

create table if not exists public.shift_templates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  roles jsonb not null check (jsonb_typeof(roles) = 'array'),
  defaults jsonb not null default '{}',
  created_by uuid references public.people (id),
  created_at timestamptz not null default now(),
  unique (school_id, name)
);
alter table public.shift_templates enable row level security;
grant select, delete on public.shift_templates to authenticated;
grant insert (school_id, name, roles, defaults, created_by), update (name, roles, defaults) on public.shift_templates to authenticated;
drop policy if exists templates_read on public.shift_templates;
create policy templates_read on public.shift_templates for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());
drop policy if exists templates_insert on public.shift_templates;
create policy templates_insert on public.shift_templates for insert to authenticated
  with check (public.is_teacher() and school_id = public.current_school_id());
drop policy if exists templates_update on public.shift_templates;
create policy templates_update on public.shift_templates for update to authenticated
  using (public.is_teacher() and school_id = public.current_school_id())
  with check (school_id = public.current_school_id());
drop policy if exists templates_delete on public.shift_templates;
create policy templates_delete on public.shift_templates for delete to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());

-- roles: offsets in minutes from the start time T of the night.
create or replace function public._role(p_name text, p_qty int, p_from int, p_to int, p_pay text default 'paid', p_aud text default 'staff')
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('role_name', p_name, 'quantity', p_qty, 'start', p_from, 'end', p_to, 'audience', p_aud, 'pay', p_pay)
$$;

create or replace function public._seed_templates(p_school uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.shift_templates (school_id, name, roles, defaults) values
  (p_school, 'Varsity football', jsonb_build_array(
     public._role('Gate', 4, -75, 120), public._role('Ticket sales', 2, -60, 75), public._role('Chain crew', 4, 0, 165),
     public._role('Announcer', 1, 0, 165), public._role('Clock', 1, 0, 165)), '{"start_time":"19:00"}'),
  (p_school, 'JV and varsity football', jsonb_build_array(
     public._role('JV gate', 3, -45, 150), public._role('JV ticket sales', 2, -45, 60), public._role('JV chain crew', 4, 0, 150),
     public._role('JV announcer', 1, 0, 150), public._role('JV clock', 1, 0, 150),
     public._role('V gate', 4, 90, 285), public._role('V ticket sales', 2, 105, 240), public._role('V chain crew', 4, 165, 330),
     public._role('V announcer', 1, 165, 330), public._role('V clock', 1, 165, 330)), '{"start_time":"16:15"}'),
  (p_school, 'Basketball', jsonb_build_array(
     public._role('Gate', 2, -30, 150), public._role('Announcer', 1, 0, 225), public._role('Clock', 1, 0, 225),
     public._role('Shot clock', 1, 0, 225), public._role('Gym supervision', 1, 0, 225, 'unpaid')), '{"start_time":"18:00"}'),
  (p_school, 'Volleyball', jsonb_build_array(
     public._role('Gate', 2, -30, 150), public._role('Announcer', 1, 0, 150), public._role('Gym supervision', 1, 0, 150, 'unpaid')),
     '{"start_time":"18:00"}'),
  (p_school, 'Wrestling', jsonb_build_array(
     public._role('Gate', 2, -30, 150), public._role('Scoreboard and clock', 1, 0, 150)), '{"start_time":"18:00"}'),
  (p_school, 'Soccer', jsonb_build_array(
     public._role('Stands supervision', 1, 0, 120, 'unpaid'), public._role('Stands supervision', 1, 120, 240, 'unpaid')),
     '{"start_time":"16:30"}'),
  (p_school, 'Afterschool Help', jsonb_build_array(
     public._role('Afterschool Help', 15, 0, 120, 'unpaid', 'students')),
     '{"start_time":"15:00","location":"803","weekdays":[2,3,4],"fixed_hours":2}'),
  (p_school, 'Dance', jsonb_build_array(
     public._role('Bag check', 4, 0, 240, 'unpaid'), public._role('Dance floor', 4, 0, 240, 'unpaid'),
     public._role('Flexible supervision', 4, 0, 240, 'unpaid'), public._role('Parking', 5, 0, 240, 'unpaid')),
     '{"start_time":"18:30"}')
  on conflict (school_id, name) do nothing;
end $$;

create or replace function public.schools_seed_templates() returns trigger
language plpgsql security definer set search_path = '' as $$
begin perform public._seed_templates(new.id); return null; end $$;
drop trigger if exists schools_seed_templates on public.schools;
create trigger schools_seed_templates after insert on public.schools
  for each row execute function public.schools_seed_templates();
select public._seed_templates(id) from public.schools;

-- ---------- recent locations ----------

create or replace view public.recent_locations with (security_invoker = true) as
select e.school_id, e.title, e.location, count(distinct e.id) as uses, max(e.created_at) as last_used
  from public.events e
 where e.location <> '' and e.archived_at is null
 group by e.school_id, e.title, e.location;
grant select on public.recent_locations to authenticated;

-- ---------- credit uses the shift's own hours and carries pay ----------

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
    v_hours := coalesce(s.fixed_hours, ev.fixed_hours);
  else
    v_hours := round(extract(epoch from
      least(coalesce(se.checked_out_at, s.ends_at), s.ends_at) - greatest(coalesce(se.checked_in_at, s.starts_at), s.starts_at)
    ) / 3600.0, 2);
  end if;
  if v_hours > 0 then
    insert into public.hours_entries (school_id, person_id, kind, hours, reason, signup_id, effective_at, created_by, pay, account_code)
    values (s.school_id, g.person_id, 'shift', v_hours, coalesce(s.role_name || ', ', '') || ev.title, g.id, s.ends_at, p_actor,
            s.pay, s.account_code);
  end if;
  update public.signups set review_status = 'present', reviewed_by = p_actor, reviewed_at = now() where id = g.id;
  perform public._clear_attention(g.id, p_actor);
  return coalesce(v_hours, 0);
end $$;

-- ---------- audience on signups ----------

create or replace function public.sign_up(p_shift_id uuid, p_request_id uuid default gen_random_uuid())
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people;
  s public.shifts;
  v_row public.signups;
  v_want text;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role not in ('student', 'staff') or v_p.status <> 'active' then raise exception 'not_a_student'; end if;

  select * into v_row from public.signups where person_id = v_p.id and request_id = p_request_id;
  if found then return v_row; end if;

  select sh.* into s from public.shifts sh join public.events e on e.id = sh.event_id
   where sh.id = p_shift_id and sh.school_id = v_p.school_id and e.archived_at is null
     and (sh.publish_at is null or sh.publish_at <= now())
   for update of sh;
  if not found then raise exception 'shift_not_found'; end if;
  if s.cancelled_at is not null then raise exception 'shift_cancelled'; end if;
  v_want := case when v_p.role = 'student' then 'students' else 'staff' end;
  if s.audience <> 'both' and s.audience <> v_want then
    raise exception 'wrong_audience';
  end if;
  if now() >= s.starts_at - make_interval(mins => s.close_minutes_before) then raise exception 'shift_closed'; end if;
  if v_p.role = 'student' and s.grades is not null and not (v_p.grade = any (s.grades)) then raise exception 'grade_not_allowed'; end if;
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

-- A teacher may place any active person on a shift, staff on a students shift included; a student only on students or both.
create or replace function public._add_signup(p_shift_id uuid, p_person_id uuid, p_actor uuid,
  p_override boolean, p_reason text)
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare s public.shifts; v_role text; v_row public.signups;
begin
  select * into s from public.shifts
   where id = p_shift_id
     and (p_actor is null or school_id = (select school_id from public.people where id = p_actor))
   for update;
  if not found then raise exception 'shift_not_found'; end if;
  if s.cancelled_at is not null then raise exception 'shift_cancelled'; end if;
  select role into v_role from public.people where id = p_person_id and school_id = s.school_id and status = 'active';
  if not found then raise exception 'person_not_found'; end if;
  if v_role = 'student' and s.audience = 'staff' then raise exception 'wrong_audience'; end if;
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

create or replace function public.set_signup_note(p_signup_id uuid, p_note text) returns public.signups
language plpgsql security definer set search_path = '' as $$
declare v_row public.signups;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.signups g set note = nullif(left(trim(coalesce(p_note, '')), 60), '')
    from public.shifts s where g.id = p_signup_id and s.id = g.shift_id and s.school_id = public.current_school_id()
  returning g.* into v_row;
  if not found then raise exception 'signup_not_found'; end if;
  return v_row;
end $$;

-- ---------- series and nights ----------

create or replace function public.series_preview(p_weekdays smallint[], p_from date, p_until date default null)
returns table (on_date date, status text)
language plpgsql stable security definer set search_path = '' as $$
declare sc public.schools; v_until date;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into sc from public.schools where id = public.current_school_id();
  v_until := coalesce(p_until, (select t.ends_on from public.terms t where t.id = public.term_for(sc.id, (p_from + time '12:00') at time zone sc.timezone)));
  if v_until is null or v_until < p_from or v_until - p_from > 400 then raise exception 'bad_range'; end if;
  return query
    select g::date,
           case when g::date = any (sc.no_school_dates) then 'skipped'
                when g::date = any (sc.minimum_days) then 'minimum_day' else 'ok' end
      from generate_series(p_from, v_until, interval '1 day') g
     where extract(isodow from g)::smallint = any (p_weekdays)
     order by 1;
end $$;

-- One event, one shift per role per date. A single date is taken as given (even a no-school day or the past).
create or replace function public.create_night(p_batch_id uuid, p_title text, p_date date, p_location text, p_roles jsonb,
  p_weekdays smallint[] default null, p_until date default null, p_credit_rule text default 'fixed')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; v_prev jsonb; v_ev uuid; r record; d record; v_sid uuid;
  v_dates date[] := '{}'; v_skipped date[] := '{}'; v_ids uuid[] := '{}'; v_series uuid;
  v_start time; v_end time; v_h numeric; v_first numeric; v_res jsonb; v_d date;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into sc from public.schools where id = v_t.school_id;
  if length(trim(coalesce(p_title, ''))) = 0 then raise exception 'title_required'; end if;
  if p_credit_rule not in ('fixed', 'actual') then raise exception 'bad_credit_rule'; end if;
  if jsonb_typeof(p_roles) <> 'array' or jsonb_array_length(p_roles) = 0 or jsonb_array_length(p_roles) > 40 then raise exception 'roles_required'; end if;
  v_prev := public._batch_open(p_batch_id, 'create_night', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  if p_weekdays is null then v_dates := array[p_date];
  else
    for d in select * from public.series_preview(p_weekdays, p_date, p_until) loop
      if d.status = 'skipped' then v_skipped := v_skipped || d.on_date; else v_dates := v_dates || d.on_date; end if;
    end loop;
  end if;
  if cardinality(v_dates) = 0 then raise exception 'no_dates'; end if;

  v_first := coalesce((p_roles -> 0 ->> 'fixed_hours')::numeric,
    round(extract(epoch from ((p_roles -> 0 ->> 'end')::time - (p_roles -> 0 ->> 'start')::time)) / 900.0) / 4.0);
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by)
  values (v_t.school_id, trim(p_title), trim(coalesce(p_location, '')), p_credit_rule, greatest(v_first, 0.25), v_t.id)
  returning id into v_ev;

  for r in select e as role, ord - 1 as pos from jsonb_array_elements(p_roles) with ordinality as x(e, ord) loop
    v_start := (r.role ->> 'start')::time; v_end := (r.role ->> 'end')::time;
    if v_end <= v_start then raise exception 'bad_times'; end if;
    v_h := coalesce((r.role ->> 'fixed_hours')::numeric, round(extract(epoch from (v_end - v_start)) / 900.0) / 4.0);
    v_series := case when p_weekdays is not null then gen_random_uuid() end;
    foreach v_d in array v_dates loop
      insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, series_id, role_name, audience, pay,
                                 account_code, position, fixed_hours)
      values (v_ev, v_t.school_id, (v_d + v_start) at time zone sc.timezone, (v_d + v_end) at time zone sc.timezone,
              greatest(coalesce((r.role ->> 'quantity')::int, 1), 1), v_series, nullif(trim(r.role ->> 'role_name'), ''),
              coalesce(r.role ->> 'audience', 'students'), coalesce(r.role ->> 'pay', 'unpaid'),
              nullif(trim(coalesce(r.role ->> 'account_code', '')), ''), r.pos, greatest(v_h, 0.25))
      returning id into v_sid;
      v_ids := v_ids || v_sid;
      insert into public.batch_items (batch_id, before) values (p_batch_id, jsonb_build_object('shift_id', v_sid, 'event_id', v_ev));
    end loop;
  end loop;

  perform public._batch_close(p_batch_id, cardinality(v_ids), '[]');
  update public.batches set result = result || jsonb_build_object('event_id', v_ev, 'shift_ids', to_jsonb(v_ids),
    'skipped_dates', to_jsonb(v_skipped)) where id = p_batch_id returning result into v_res;
  return v_res;
end $$;

-- Copies the roles of the event's first night to a new date (and start time), never the signups.
create or replace function public.duplicate_event(p_batch_id uuid, p_event_id uuid, p_date date, p_start time default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; v_prev jsonb; ev public.events; v_ev uuid; s record; v_first timestamp;
  v_shift interval; v_sid uuid; v_ids uuid[] := '{}'; v_res jsonb;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into sc from public.schools where id = v_t.school_id;
  select * into ev from public.events where id = p_event_id and school_id = v_t.school_id;
  if not found then raise exception 'event_not_found'; end if;
  v_prev := public._batch_open(p_batch_id, 'create_night', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  select min(starts_at at time zone sc.timezone) into v_first from public.shifts where event_id = ev.id;
  if v_first is null then raise exception 'event_has_no_shifts'; end if;
  v_shift := (p_date - v_first::date) * interval '1 day'
             + case when p_start is null then interval '0' else p_start - v_first::time end;
  insert into public.events (school_id, title, description, location, credit_rule, fixed_hours, drop_in, created_by)
  values (ev.school_id, ev.title, ev.description, ev.location, ev.credit_rule, ev.fixed_hours, ev.drop_in, v_t.id)
  returning id into v_ev;
  for s in select * from public.shifts where event_id = ev.id and (starts_at at time zone sc.timezone)::date = v_first::date
            order by position, starts_at loop
    insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, grades, close_minutes_before, qr_enabled,
                               role_name, audience, pay, account_code, position, fixed_hours)
    values (v_ev, s.school_id, ((s.starts_at at time zone sc.timezone) + v_shift) at time zone sc.timezone,
            ((s.ends_at at time zone sc.timezone) + v_shift) at time zone sc.timezone, s.capacity, s.grades,
            s.close_minutes_before, s.qr_enabled, s.role_name, s.audience, s.pay, s.account_code, s.position, s.fixed_hours)
    returning id into v_sid;
    v_ids := v_ids || v_sid;
    insert into public.batch_items (batch_id, before) values (p_batch_id, jsonb_build_object('shift_id', v_sid, 'event_id', v_ev));
  end loop;
  perform public._batch_close(p_batch_id, cardinality(v_ids), '[]');
  update public.batches set result = result || jsonb_build_object('event_id', v_ev, 'shift_ids', to_jsonb(v_ids))
   where id = p_batch_id returning result into v_res;
  return v_res;
end $$;

create or replace function public.save_template(p_event_id uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; sc public.schools; ev public.events; v_first timestamp; v_roles jsonb; v_id uuid;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'name_required'; end if;
  select * into sc from public.schools where id = v_t.school_id;
  select * into ev from public.events where id = p_event_id and school_id = v_t.school_id;
  if not found then raise exception 'event_not_found'; end if;
  select min(starts_at at time zone sc.timezone) into v_first from public.shifts where event_id = ev.id;
  if v_first is null then raise exception 'event_has_no_shifts'; end if;
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('role_name', s.role_name, 'quantity', s.capacity,
           'start', (extract(epoch from (s.starts_at at time zone sc.timezone) - v_first) / 60)::int,
           'end', (extract(epoch from (s.ends_at at time zone sc.timezone) - v_first) / 60)::int,
           'audience', s.audience, 'pay', s.pay, 'account_code', s.account_code, 'fixed_hours', s.fixed_hours))
           order by s.position, s.starts_at)
    into v_roles from public.shifts s
   where s.event_id = ev.id and (s.starts_at at time zone sc.timezone)::date = v_first::date;
  insert into public.shift_templates (school_id, name, roles, defaults, created_by)
  values (v_t.school_id, trim(p_name), v_roles,
          jsonb_build_object('start_time', to_char(v_first, 'HH24:MI'), 'location', ev.location), v_t.id)
  on conflict (school_id, name) do update set roles = excluded.roles, defaults = excluded.defaults
  returning id into v_id;
  return v_id;
end $$;

-- ---------- grant hours, stipends included ----------

drop function if exists public.bulk_add_hours(uuid, uuid[], numeric, text);
create or replace function public.bulk_add_hours(p_batch_id uuid, p_person_ids uuid[], p_hours numeric, p_reason text,
  p_kind text default 'manual', p_pay text default 'unpaid', p_account_code text default null,
  p_effective_on date default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; v_prev jsonb; v_ids uuid[]; v_id uuid; v_at timestamptz;
  v_applied integer := 0; v_skipped jsonb := '[]'; v_entry uuid;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if p_hours is null or p_hours = 0 then raise exception 'bad_hours'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  if p_kind not in ('manual', 'stipend') then raise exception 'bad_kind'; end if;
  if p_pay not in ('unpaid', 'paid') then raise exception 'bad_pay'; end if;
  select * into sc from public.schools where id = v_t.school_id;
  v_at := case when p_effective_on is null or p_effective_on = (now() at time zone sc.timezone)::date then now()
               else (p_effective_on + time '12:00') at time zone sc.timezone end;
  v_ids := public._batch_ids(p_person_ids);
  v_prev := public._batch_open(p_batch_id, 'add_hours', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  foreach v_id in array v_ids loop
    begin
      if not exists (select 1 from public.people where id = v_id and school_id = v_t.school_id and status = 'active') then
        raise exception 'person_not_found';
      end if;
      insert into public.hours_entries (school_id, person_id, kind, hours, reason, effective_at, created_by, pay, account_code)
      values (v_t.school_id, v_id, p_kind, p_hours, trim(p_reason), v_at, v_t.id, p_pay, nullif(trim(coalesce(p_account_code, '')), ''))
      returning id into v_entry;
      insert into public.batch_items (batch_id, entry_id, before)
      values (p_batch_id, v_entry, jsonb_build_object('person_id', v_id));
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', v_id, 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch_id, v_applied, v_skipped);
end $$;

-- ---------- cancel a shift ----------

create or replace function public.cancel_shift(p_batch_id uuid, p_shift_id uuid, p_reason text, p_credit_present boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; s public.shifts; ev public.events; v_prev jsonb; g record; se public.sessions;
  v_applied integer := 0; v_skipped jsonb := '[]'; v_credited boolean; v_entry uuid;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  select * into s from public.shifts where id = p_shift_id and school_id = v_t.school_id for update;
  if not found then raise exception 'shift_not_found'; end if;
  v_prev := public._batch_open(p_batch_id, 'cancel_shift', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;
  if s.cancelled_at is not null then raise exception 'already_cancelled'; end if;
  select * into sc from public.schools where id = s.school_id;
  select * into ev from public.events where id = s.event_id;

  perform set_config('gatsby.hold_promotion', 'on', true);
  update public.shifts set cancelled_at = now(), cancel_reason = trim(p_reason) where id = s.id;
  insert into public.batch_items (batch_id, before) values (p_batch_id, jsonb_build_object('shift_id', s.id));

  for g in select * from public.signups where shift_id = s.id and state = 'active' order by seq loop
    begin
      select * into se from public.sessions where signup_id = g.id;
      v_credited := p_credit_present and g.slot = 'confirmed' and found and now() >= s.starts_at;
      if v_credited then
        if se.checked_out_at is null then
          update public.sessions set checked_out_at = least(now(), s.ends_at) where id = se.id;
        end if;
        perform public._credit_signup(g.id, v_t.id);
        select id into v_entry from public.hours_entries where signup_id = g.id and kind = 'shift' and voided_at is null;
        insert into public.batch_items (batch_id, signup_id, entry_id, before) values (p_batch_id, g.id, v_entry,
          jsonb_build_object('credited', true, 'review_status', g.review_status, 'reviewed_by', g.reviewed_by,
            'reviewed_at', g.reviewed_at, 'session_checked_out_at', se.checked_out_at, 'shift_id', s.id));
      else
        -- Removing a signup voids its hours; one already reviewed present keeps its verified credit and is reported instead.
        if g.review_status = 'present' then raise exception 'already_credited'; end if;
        perform public._remove_signup(g.id, 'cancelled: ' || trim(p_reason), v_t.id);
        insert into public.batch_items (batch_id, signup_id, before) values (p_batch_id, g.id,
          jsonb_build_object('credited', false, 'slot', g.slot, 'review_status', g.review_status, 'shift_id', s.id));
        if g.slot = 'confirmed' then
          perform public._enqueue_sms(g.person_id, 'shift_cancelled', s.id, g.id,
            'Gatsby: ' || coalesce(nullif(public._sms_clean(coalesce(s.role_name || ' ', '') || ev.title, 45), ''), 'Your shift')
              || ' ' || to_char(s.starts_at at time zone sc.timezone, 'Dy FMHH12:MI AM') || ' is cancelled.',
            s.ends_at, v_t.id);
        end if;
      end if;
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', g.id, 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch_id, v_applied, v_skipped);
end $$;

-- ---------- undo: the existing body plus create_night and cancel_shift ----------

create or replace function public.undo_batch(p_batch_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; b public.batches; it public.batch_items;
  v_reverted integer := 0; v_skipped jsonb := '[]';
  g public.signups; s public.shifts; v_slot text; v_reason text; v_sid uuid;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  select * into b from public.batches where id = p_batch_id and school_id = v_t.school_id for update;
  if not found then raise exception 'batch_not_found'; end if;
  if b.voided_at is not null then raise exception 'batch_already_undone'; end if;
  update public.batches set voided_at = now(), voided_by = v_t.id, void_reason = trim(p_reason) where id = b.id;
  v_reason := 'batch undone: ' || trim(p_reason);

  for it in select * from public.batch_items where batch_id = b.id order by id loop
    begin
      if b.kind = 'review' then
        select * into g from public.signups where id = it.signup_id for update;
        if g.review_status is distinct from (it.before ->> 'set') then raise exception 'changed_since'; end if;
        if it.before ->> 'set' = 'present' then
          update public.hours_entries set voided_at = now(), voided_by = v_t.id, void_reason = v_reason
           where signup_id = g.id and kind = 'shift' and voided_at is null;
        end if;
        if (it.before ->> 'session_existed')::boolean then
          update public.sessions
             set checked_out_at = (it.before ->> 'session_checked_out_at')::timestamptz,
                 attention_cleared_at = (it.before ->> 'session_attention_cleared_at')::timestamptz,
                 attention_cleared_by = (it.before ->> 'session_attention_cleared_by')::uuid
           where signup_id = g.id;
        elsif it.before ->> 'set' = 'present' then
          delete from public.sessions where signup_id = g.id;
        end if;
        update public.signups
           set review_status = it.before ->> 'review_status',
               reviewed_by = (it.before ->> 'reviewed_by')::uuid,
               reviewed_at = (it.before ->> 'reviewed_at')::timestamptz
         where id = g.id;
        if it.before ->> 'review_status' = 'present' then perform public._credit_signup(g.id, v_t.id); end if;

      elsif b.kind = 'add_hours' then
        update public.hours_entries set voided_at = now(), voided_by = v_t.id, void_reason = v_reason
         where id = it.entry_id and voided_at is null;
        if not found then raise exception 'changed_since'; end if;

      elsif b.kind = 'add_to_shift' then
        if not exists (select 1 from public.signups where id = it.signup_id and state = 'active') then
          raise exception 'changed_since';
        end if;
        perform public._remove_signup(it.signup_id, v_reason, v_t.id);

      elsif b.kind = 'remove' or (b.kind = 'cancel_shift' and it.signup_id is not null and (it.before ->> 'credited')::boolean is false) then
        select * into g from public.signups where id = it.signup_id;
        if g.state <> 'removed' then raise exception 'changed_since'; end if;
        select * into s from public.shifts where id = g.shift_id for update;
        if b.kind = 'cancel_shift' then
          update public.shifts set cancelled_at = null, cancel_reason = null where id = s.id;
        end if;
        if exists (select 1 from public.signups where shift_id = g.shift_id and person_id = g.person_id and state = 'active') then
          raise exception 'already_signed_up';
        end if;
        v_slot := case when it.before ->> 'slot' = 'confirmed'
                        and (select count(*) from public.signups
                              where shift_id = g.shift_id and state = 'active' and slot = 'confirmed') < s.capacity
                       then 'confirmed' else 'waitlist' end;
        update public.signups
           set state = 'active', slot = v_slot,
               removed_reason = null, removed_by = null, removed_at = null
         where id = g.id;
        if it.before ->> 'review_status' = 'present' then perform public._credit_signup(g.id, v_t.id); end if;

      elsif b.kind = 'cancel_shift' and it.signup_id is null then
        update public.shifts set cancelled_at = null, cancel_reason = null where id = (it.before ->> 'shift_id')::uuid;
        select * into s from public.shifts where id = (it.before ->> 'shift_id')::uuid;
        if s.starts_at > now() then perform public._enqueue_shift_changed(s.id); end if;

      elsif b.kind = 'cancel_shift' then
        update public.shifts set cancelled_at = null, cancel_reason = null where id = (it.before ->> 'shift_id')::uuid;
        update public.hours_entries set voided_at = now(), voided_by = v_t.id, void_reason = v_reason
         where signup_id = it.signup_id and kind = 'shift' and voided_at is null;
        update public.sessions set checked_out_at = (it.before ->> 'session_checked_out_at')::timestamptz
         where signup_id = it.signup_id;
        update public.signups
           set review_status = it.before ->> 'review_status',
               reviewed_by = (it.before ->> 'reviewed_by')::uuid,
               reviewed_at = (it.before ->> 'reviewed_at')::timestamptz
         where id = it.signup_id;
        if it.before ->> 'review_status' = 'present' then perform public._credit_signup(it.signup_id, v_t.id); end if;

      elsif b.kind = 'create_night' then
        v_sid := (it.before ->> 'shift_id')::uuid;
        if exists (select 1 from public.signups where shift_id = v_sid) then raise exception 'changed_since'; end if;
        delete from public.shifts where id = v_sid;
        delete from public.events e where e.id = (it.before ->> 'event_id')::uuid
           and not exists (select 1 from public.shifts x where x.event_id = e.id);
      end if;

      update public.batch_items set undo_result = 'reverted' where id = it.id;
      v_reverted := v_reverted + 1;
    exception when others then
      update public.batch_items set undo_result = sqlerrm where id = it.id;
      v_skipped := v_skipped || jsonb_build_object('id', coalesce(it.signup_id, it.entry_id), 'reason', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('batch_id', b.id, 'reverted', v_reverted, 'skipped', v_skipped);
end $$;

-- ---------- grants ----------

revoke all on function
  public._role(text, int, int, int, text, text), public._seed_templates(uuid), public.schools_seed_templates(),
  public.set_signup_note(uuid, text), public.series_preview(smallint[], date, date),
  public.create_night(uuid, text, date, text, jsonb, smallint[], date, text),
  public.duplicate_event(uuid, uuid, date, time), public.save_template(uuid, text),
  public.bulk_add_hours(uuid, uuid[], numeric, text, text, text, text, date),
  public.cancel_shift(uuid, uuid, text, boolean), public.shift_account_codes(), public.hours_account_codes(uuid)
  from public, anon, authenticated;
grant execute on function
  public.set_signup_note(uuid, text), public.series_preview(smallint[], date, date),
  public.create_night(uuid, text, date, text, jsonb, smallint[], date, text),
  public.duplicate_event(uuid, uuid, date, time), public.save_template(uuid, text),
  public.bulk_add_hours(uuid, uuid[], numeric, text, text, text, text, date),
  public.cancel_shift(uuid, uuid, text, boolean), public.shift_account_codes(), public.hours_account_codes(uuid)
  to authenticated;
