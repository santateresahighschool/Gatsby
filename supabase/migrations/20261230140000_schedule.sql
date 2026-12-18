-- Calendar data layer (ADR 0036): shifts on hand-picked dates, copies, edits and deletes with an undo log,
-- a per-shift location override, an updated_at token for stale drags, and change texts that settle for 2 minutes.
-- Idempotent: every statement can run twice. Creations reuse batches kind create_night; edits and deletes log in
-- schedule_batches / schedule_edits so batches.kind stays as ADR 0026 left it.

-- ---------- shifts: location override and the edit token ----------

alter table public.shifts
  add column if not exists location text,
  add column if not exists updated_at timestamptz not null default clock_timestamp();
-- shifts select is granted per column (account_code stays hidden), so new columns need their own grant.
grant select (location, updated_at) on public.shifts to authenticated;

-- clock_timestamp, not now(): two edits in one transaction still get distinct tokens. Signup counts and series_id
-- are left out on purpose, so a student signing up never makes a teacher's drag stale.
create or replace function public.shifts_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists shifts_touch on public.shifts;
create trigger shifts_touch before update of starts_at, ends_at, capacity, location, role_name, audience, pay, grades,
    publish_at, close_minutes_before, qr_enabled, fixed_hours, cancelled_at, cancel_reason, event_id, room_id on public.shifts
  for each row when ((old.starts_at, old.ends_at, old.capacity, old.location, old.role_name, old.audience, old.pay, old.grades,
                      old.publish_at, old.close_minutes_before, old.qr_enabled, old.fixed_hours, old.cancelled_at,
                      old.cancel_reason, old.event_id, old.room_id)
                     is distinct from
                     (new.starts_at, new.ends_at, new.capacity, new.location, new.role_name, new.audience, new.pay, new.grades,
                      new.publish_at, new.close_minutes_before, new.qr_enabled, new.fixed_hours, new.cancelled_at,
                      new.cancel_reason, new.event_id, new.room_id))
  execute function public.shifts_touch();

-- ---------- events: a calendar tag ----------

alter table public.events add column if not exists tag text;
alter table public.events drop constraint if exists events_tag_check;
alter table public.events add constraint events_tag_check
  check (tag is null or (tag = lower(tag) and length(tag) between 1 and 24));

-- ---------- location presets ----------

create table if not exists public.location_presets (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  match text not null check (length(trim(match)) > 0),
  location text not null check (length(trim(location)) > 0),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists location_presets_match on public.location_presets (school_id, lower(match));
alter table public.location_presets enable row level security;
grant select on public.location_presets to authenticated;
drop policy if exists location_presets_read on public.location_presets;
create policy location_presets_read on public.location_presets for select to authenticated
  using (public.is_console() and school_id = public.current_school_id());

create or replace function public._seed_location_presets(p_school uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.location_presets (school_id, match, location, position)
  values (p_school, 'basketball', 'Gym', 0), (p_school, 'badminton', 'Gym', 1),
         (p_school, 'volleyball', 'Gym', 2), (p_school, 'football', 'Football Field', 3)
  on conflict do nothing
$$;

create or replace function public.schools_seed_location_presets() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public._seed_location_presets(new.id);
  return null;
end $$;

-- Existing schools get the defaults once, on the first apply (before the seed trigger exists); a rerun leaves
-- every list alone, so a school whose list was saved (even emptied) keeps it.
do $$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.schools'::regclass
                  and tgname = 'schools_seed_location_presets') then
    perform public._seed_location_presets(s.id) from public.schools s
      where not exists (select 1 from public.location_presets p where p.school_id = s.id);
  end if;
end $$;

drop trigger if exists schools_seed_location_presets on public.schools;
create trigger schools_seed_location_presets after insert on public.schools
  for each row execute function public.schools_seed_location_presets();

-- Replaces the school's whole list in one go: array order is the position, blanks dropped, first match wins.
create or replace function public.save_location_presets(p_presets jsonb) returns setof public.location_presets
language plpgsql security definer set search_path = '' as $$
declare v_t public.people;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if p_presets is null or jsonb_typeof(p_presets) <> 'array' then raise exception 'bad_presets'; end if;
  if jsonb_array_length(p_presets) > 200 then raise exception 'too_many_presets'; end if;
  delete from public.location_presets where school_id = v_t.school_id;
  insert into public.location_presets (school_id, match, location, position)
  select v_t.school_id, d.m, d.l, (row_number() over (order by d.ord) - 1)::integer
    from (select distinct on (lower(trim(e ->> 'match'))) trim(e ->> 'match') as m, trim(e ->> 'location') as l, ord
            from jsonb_array_elements(p_presets) with ordinality as x(e, ord)
           where length(trim(coalesce(e ->> 'match', ''))) > 0 and length(trim(coalesce(e ->> 'location', ''))) > 0
           order by lower(trim(e ->> 'match')), ord) d
   order by d.ord;
  return query select * from public.location_presets where school_id = v_t.school_id order by position;
end $$;

-- ---------- the schedule log ----------

create table if not exists public.schedule_batches (
  id uuid primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  actor uuid not null references public.people (id),
  kind text not null check (kind in ('edit', 'delete')),
  quiet boolean not null default false,
  result jsonb,
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  undone_by uuid references public.people (id)
);
create index if not exists schedule_batches_school on public.schedule_batches (school_id, created_at desc);

-- shift_id has no foreign key: a deleted shift keeps its log row so undo can put it back.
create table if not exists public.schedule_edits (
  id bigint generated always as identity primary key,
  batch_id uuid not null references public.schedule_batches (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  actor uuid not null references public.people (id),
  shift_id uuid not null,
  op text not null check (op in ('edit', 'delete', 'create')),
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now(),
  undone_at timestamptz
);
create index if not exists schedule_edits_batch on public.schedule_edits (batch_id);
-- A deleted shift's account_code is kept out of the readable snapshot (shifts never grant it either) and lives in
-- this column, which no client can select; undo puts it back.
alter table public.schedule_edits add column if not exists account_code text;

alter table public.schedule_batches enable row level security;
alter table public.schedule_edits enable row level security;
grant select on public.schedule_batches to authenticated;
revoke select on public.schedule_edits from authenticated;
grant select (id, batch_id, school_id, actor, shift_id, op, before, after, created_at, undone_at)
  on public.schedule_edits to authenticated;
drop policy if exists schedule_batches_read on public.schedule_batches;
create policy schedule_batches_read on public.schedule_batches for select to authenticated
  using (public.is_console() and school_id = public.current_school_id());
drop policy if exists schedule_edits_read on public.schedule_edits;
create policy schedule_edits_read on public.schedule_edits for select to authenticated
  using (public.is_console() and school_id = public.current_school_id());

-- ---------- internals ----------

create or replace function public._sched_actor() returns public.people
language plpgsql stable security definer set search_path = '' as $$
declare v public.people;
begin
  select * into v from public.people where auth_user_id = auth.uid() and status = 'active' and role = 'staff';
  if not found then raise exception 'not_a_teacher'; end if;
  return v;
end $$;

-- Mirrors _batch_open: the stored result when this exact batch already ran, null when the caller should work.
create or replace function public._sched_open(p_id uuid, p_kind text, p_actor uuid, p_school uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.schedule_batches;
begin
  if p_id is null then raise exception 'batch_id_required'; end if;
  if exists (select 1 from public.batches where id = p_id) then raise exception 'batch_id_in_use'; end if;
  insert into public.schedule_batches (id, school_id, actor, kind) values (p_id, p_school, p_actor, p_kind)
  on conflict (id) do nothing;
  if found then return null; end if;
  select * into b from public.schedule_batches where id = p_id;
  if b.school_id <> p_school or b.kind <> p_kind or b.actor <> p_actor or b.result is null then
    raise exception 'batch_id_in_use';
  end if;
  return b.result;
end $$;

-- What an edit changes, as logged and compared on undo.
create or replace function public._sched_snap(s public.shifts, p_title text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('starts_at', s.starts_at, 'ends_at', s.ends_at, 'capacity', s.capacity,
                            'location', s.location, 'title', p_title)
$$;

-- Typed comparison, so a session timezone that prints timestamps differently never reads as a change.
create or replace function public._sched_same(a jsonb, b jsonb) returns boolean
language sql stable set search_path = '' as $$
  select (a ->> 'starts_at')::timestamptz is not distinct from (b ->> 'starts_at')::timestamptz
     and (a ->> 'ends_at')::timestamptz is not distinct from (b ->> 'ends_at')::timestamptz
     and (a ->> 'capacity')::integer is not distinct from (b ->> 'capacity')::integer
     and (a ->> 'location') is not distinct from (b ->> 'location')
     and (a ->> 'title') is not distinct from (b ->> 'title')
$$;

-- Picked dates: nulls dropped, duplicates merged, sorted, capped.
create or replace function public._sched_dates(p_dates date[], p_per integer) returns date[]
language plpgsql immutable set search_path = '' as $$
declare v date[];
begin
  select coalesce(array_agg(distinct d order by d), '{}') into v from unnest(p_dates) d where d is not null;
  if cardinality(v) = 0 then raise exception 'no_dates'; end if;
  if cardinality(v) > 400 then raise exception 'too_many_dates'; end if;
  if cardinality(v) * greatest(p_per, 1) > 2000 then raise exception 'too_many_shifts'; end if;
  return v;
end $$;

-- ---------- create on picked dates ----------

-- A set of dates, not a rule: every picked date is kept, a no-school day included (explicit wins); the result
-- names the picked dates that are no-school or minimum days so the screen can say so.
create or replace function public.create_on_dates(p_batch_id uuid, p_title text, p_dates date[], p_location text,
  p_roles jsonb, p_credit_rule text default 'fixed', p_tag text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; v_prev jsonb; v_ev uuid; r record; v_sid uuid; v_d date;
  v_dates date[]; v_ids uuid[] := '{}'; v_series uuid; v_start time; v_end time; v_h numeric; v_first numeric;
  v_tag text; v_res jsonb;
begin
  v_t := public._sched_actor();
  select * into sc from public.schools where id = v_t.school_id;
  if length(trim(coalesce(p_title, ''))) = 0 then raise exception 'title_required'; end if;
  if p_credit_rule not in ('fixed', 'actual') then raise exception 'bad_credit_rule'; end if;
  if p_roles is null or jsonb_typeof(p_roles) <> 'array' or jsonb_array_length(p_roles) = 0 or jsonb_array_length(p_roles) > 40 then
    raise exception 'roles_required';
  end if;
  v_dates := public._sched_dates(p_dates, jsonb_array_length(p_roles));
  v_tag := nullif(lower(trim(coalesce(p_tag, ''))), '');
  if length(v_tag) > 24 then raise exception 'bad_tag'; end if;
  v_prev := public._batch_open(p_batch_id, 'create_night', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  v_first := coalesce((p_roles -> 0 ->> 'fixed_hours')::numeric,
    round(extract(epoch from ((p_roles -> 0 ->> 'end')::time - (p_roles -> 0 ->> 'start')::time)) / 900.0) / 4.0);
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by, tag)
  values (v_t.school_id, trim(p_title), trim(coalesce(p_location, '')), p_credit_rule, greatest(v_first, 0.25), v_t.id, v_tag)
  returning id into v_ev;
  if not public.can('plan', v_ev) then raise exception 'not_allowed'; end if;

  for r in select e as role, ord - 1 as pos from jsonb_array_elements(p_roles) with ordinality as x(e, ord) loop
    v_start := (r.role ->> 'start')::time; v_end := (r.role ->> 'end')::time;
    if v_end <= v_start then raise exception 'bad_times'; end if;
    v_h := coalesce((r.role ->> 'fixed_hours')::numeric, round(extract(epoch from (v_end - v_start)) / 900.0) / 4.0);
    v_series := case when cardinality(v_dates) > 1 then gen_random_uuid() end;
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
      'no_school_dates', (select coalesce(jsonb_agg(d order by d), '[]') from unnest(v_dates) d where d = any (sc.no_school_dates)),
      'minimum_days', (select coalesce(jsonb_agg(d order by d), '[]') from unnest(v_dates) d where d = any (sc.minimum_days)))
   where id = p_batch_id returning result into v_res;
  return v_res;
end $$;

-- ---------- copy shifts onto picked dates ----------

-- Same event, same series (one is started if the source had none), same local times of day; never the signups.
create or replace function public.copy_shifts_to_dates(p_batch_id uuid, p_shift_ids uuid[], p_dates date[])
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; v_prev jsonb; v_src uuid[]; v_dates date[]; v_id uuid; s public.shifts;
  v_d date; v_ls timestamp; v_le timestamp; v_start timestamptz; v_end timestamptz; v_sid uuid; v_ids uuid[] := '{}';
  v_res jsonb;
begin
  v_t := public._sched_actor();
  select * into sc from public.schools where id = v_t.school_id;
  select coalesce(array_agg(distinct x), '{}') into v_src from unnest(p_shift_ids) x where x is not null;
  if cardinality(v_src) = 0 then raise exception 'no_shifts'; end if;
  v_dates := public._sched_dates(p_dates, cardinality(v_src));
  v_prev := public._batch_open(p_batch_id, 'create_night', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  foreach v_id in array v_src loop
    select * into s from public.shifts where id = v_id and school_id = v_t.school_id for update;
    if not found then raise exception 'shift_not_found'; end if;
    if not public.can('plan', s.event_id) then raise exception 'not_allowed'; end if;
    if s.series_id is null then
      update public.shifts set series_id = gen_random_uuid() where id = s.id returning series_id into s.series_id;
    end if;
    v_ls := s.starts_at at time zone sc.timezone;
    v_le := s.ends_at at time zone sc.timezone;
    foreach v_d in array v_dates loop
      v_start := (v_d + v_ls::time) at time zone sc.timezone;
      -- An end on the next local day stays on the next day, at the same wall clock.
      v_end := ((v_d + (v_le::date - v_ls::date)) + v_le::time) at time zone sc.timezone;
      if v_end <= v_start then v_end := v_start + (s.ends_at - s.starts_at); end if;
      insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, grades, close_minutes_before, qr_enabled,
                                 series_id, role_name, audience, pay, account_code, position, fixed_hours, location, room_id)
      values (s.event_id, s.school_id, v_start, v_end, s.capacity, s.grades, s.close_minutes_before, s.qr_enabled,
              s.series_id, s.role_name, s.audience, s.pay, s.account_code, s.position, s.fixed_hours, s.location, s.room_id)
      returning id into v_sid;
      v_ids := v_ids || v_sid;
      insert into public.batch_items (batch_id, before) values (p_batch_id, jsonb_build_object('shift_id', v_sid, 'event_id', s.event_id));
    end loop;
  end loop;

  perform public._batch_close(p_batch_id, cardinality(v_ids), '[]');
  update public.batches set result = result || jsonb_build_object('shift_ids', to_jsonb(v_ids))
   where id = p_batch_id returning result into v_res;
  return v_res;
end $$;

-- ---------- edit ----------

-- Each item is one shift. Times are absolute (start, end) or relative (move_days in local time so a DST
-- crossing keeps the wall clock, delta_minutes on both ends). expected_updated_at refuses a stale drag.
create or replace function public.edit_shifts(p_batch_id uuid, p_items jsonb, p_quiet boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; v_prev jsonb; it record; v_id uuid; s public.shifts; ev public.events;
  v_start timestamptz; v_end timestamptz; v_cap integer; v_loc text; v_title text; v_before jsonb; v_after jsonb;
  v_applied integer := 0; v_skipped jsonb := '[]'; v_rows jsonb := '[]'; v_ids uuid[] := '{}'; v_texting integer;
  v_wait uuid[]; v_promoted uuid[] := '{}'; v_was text := current_setting('gatsby.quiet_schedule', true); v_res jsonb;
begin
  v_t := public._sched_actor();
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'bad_items'; end if;
  if jsonb_array_length(p_items) > 500 then raise exception 'batch_too_large'; end if;
  v_prev := public._sched_open(p_batch_id, 'edit', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;
  select * into sc from public.schools where id = v_t.school_id;
  update public.schedule_batches set quiet = coalesce(p_quiet, false) where id = p_batch_id;
  perform set_config('gatsby.quiet_schedule', case when p_quiet then 'on' else 'off' end, true);

  for it in select e from jsonb_array_elements(p_items) as x(e) loop
    v_id := null;
    begin
      v_id := (it.e ->> 'shift_id')::uuid;
      select * into s from public.shifts where id = v_id and school_id = v_t.school_id for update;
      if not found then raise exception 'shift_not_found'; end if;
      if not public.can('plan', s.event_id) then raise exception 'not_allowed'; end if;
      if s.cancelled_at is not null then raise exception 'cancelled'; end if;
      if (it.e ->> 'expected_updated_at') is not null and (it.e ->> 'expected_updated_at')::timestamptz <> s.updated_at then
        raise exception 'stale';
      end if;
      select * into ev from public.events where id = s.event_id for update;

      v_start := coalesce((it.e ->> 'start')::timestamptz, s.starts_at);
      v_end := coalesce((it.e ->> 'end')::timestamptz, s.ends_at);
      if (it.e ->> 'move_days') is not null then
        v_start := ((v_start at time zone sc.timezone) + make_interval(days => (it.e ->> 'move_days')::int)) at time zone sc.timezone;
        v_end := ((v_end at time zone sc.timezone) + make_interval(days => (it.e ->> 'move_days')::int)) at time zone sc.timezone;
      end if;
      if (it.e ->> 'delta_minutes') is not null then
        v_start := v_start + make_interval(mins => (it.e ->> 'delta_minutes')::int);
        v_end := v_end + make_interval(mins => (it.e ->> 'delta_minutes')::int);
      end if;
      v_cap := coalesce((it.e ->> 'capacity')::int, s.capacity);
      v_loc := case when it.e ? 'location' then nullif(trim(coalesce(it.e ->> 'location', '')), '') else s.location end;
      v_title := ev.title;
      if (it.e ->> 'title_if_single') is not null then
        v_title := trim(it.e ->> 'title_if_single');
        if v_title = '' then raise exception 'title_required'; end if;
        if v_title <> ev.title and (select count(*) from public.shifts x where x.event_id = ev.id) <> 1 then
          raise exception 'title_shared';
        end if;
      end if;

      if v_end <= v_start then raise exception 'bad_times'; end if;
      if v_cap < 1 then raise exception 'bad_capacity'; end if;
      if v_cap < s.confirmed_count then raise exception 'below_confirmed'; end if;
      v_before := public._sched_snap(s, ev.title);
      if (v_start, v_end, v_cap, v_loc, v_title) is not distinct from (s.starts_at, s.ends_at, s.capacity, s.location, ev.title) then
        raise exception 'no_change';
      end if;
      if v_start <> s.starts_at and exists (select 1 from public.sessions se where se.shift_id = s.id and se.checked_in_at is not null) then
        raise exception 'started';
      end if;

      select coalesce(array_agg(g.id), '{}') into v_wait from public.signups g
       where g.shift_id = s.id and g.state = 'active' and g.slot = 'waitlist';
      if (v_start, v_end, v_cap, v_loc) is distinct from (s.starts_at, s.ends_at, s.capacity, s.location) then
        update public.shifts set starts_at = v_start, ends_at = v_end, capacity = v_cap, location = v_loc where id = s.id;
      end if;
      if v_title <> ev.title then update public.events set title = v_title where id = ev.id; end if;
      select * into s from public.shifts where id = v_id;
      v_promoted := v_promoted || array(select g.id from public.signups g
                                         where g.id = any (v_wait) and g.state = 'active' and g.slot = 'confirmed');
      v_after := public._sched_snap(s, v_title);
      insert into public.schedule_edits (batch_id, school_id, actor, shift_id, op, before, after)
      values (p_batch_id, v_t.school_id, v_t.id, s.id, 'edit', v_before, v_after);
      v_rows := v_rows || jsonb_build_object('id', s.id, 'updated_at', s.updated_at, 'starts_at', s.starts_at,
                                             'ends_at', s.ends_at, 'capacity', s.capacity, 'location', s.location);
      v_ids := v_ids || s.id;
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', coalesce(v_id::text, it.e ->> 'shift_id'), 'reason', sqlerrm);
    end;
  end loop;
  perform set_config('gatsby.quiet_schedule', coalesce(v_was, ''), true);

  select count(*) into v_texting from public.outbound_messages
   where shift_id = any (v_ids) and kind = 'shift_changed' and status = 'queued';
  -- A raised capacity can promote waitlisted students. That cannot be taken back, so such a batch offers no undo;
  -- promoted says how many, and promoted_signups lets "Don't text" pull their texts back.
  v_res := jsonb_build_object('batch_id', p_batch_id, 'applied', v_applied, 'skipped', v_skipped,
                              'texting', v_texting, 'rows', v_rows, 'promoted', cardinality(v_promoted),
                              'promoted_signups', to_jsonb(v_promoted));
  update public.schedule_batches set result = v_res where id = p_batch_id;
  return v_res;
end $$;

-- ---------- delete ----------

-- Only shifts nobody ever signed up for. The full row (and its event) is logged so undo puts back the same id.
create or replace function public.delete_empty_shifts(p_batch_id uuid, p_shift_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; v_prev jsonb; v_ids uuid[]; v_id uuid; s public.shifts; ev public.events;
  v_applied integer := 0; v_skipped jsonb := '[]'; v_res jsonb;
begin
  v_t := public._sched_actor();
  v_ids := public._batch_ids(p_shift_ids);
  v_prev := public._sched_open(p_batch_id, 'delete', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  foreach v_id in array v_ids loop
    begin
      select * into s from public.shifts where id = v_id and school_id = v_t.school_id for update;
      if not found then raise exception 'shift_not_found'; end if;
      if not public.can('plan', s.event_id) then raise exception 'not_allowed'; end if;
      if exists (select 1 from public.signups where shift_id = s.id) then raise exception 'has_signups'; end if;
      select * into ev from public.events where id = s.event_id;
      begin
        delete from public.shifts where id = s.id;
        if not exists (select 1 from public.shifts x where x.event_id = ev.id) then
          delete from public.events where id = ev.id;
        end if;
      exception when foreign_key_violation then
        raise exception 'has_history';
      end;
      insert into public.schedule_edits (batch_id, school_id, actor, shift_id, op, before, account_code)
      values (p_batch_id, v_t.school_id, v_t.id, s.id, 'delete',
              jsonb_build_object('shift', to_jsonb(s) - 'account_code', 'event', to_jsonb(ev)), s.account_code);
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', v_id, 'reason', sqlerrm);
    end;
  end loop;
  v_res := jsonb_build_object('batch_id', p_batch_id, 'applied', v_applied, 'skipped', v_skipped);
  update public.schedule_batches set result = v_res where id = p_batch_id;
  return v_res;
end $$;

-- ---------- undo ----------

-- A create_night batch (create_on_dates, copy_shifts_to_dates, create_night) is undone here for planners too, since
-- undo_batch is admin only. Otherwise the schedule batch is walked newest first; an item that cannot be reverted is
-- reported and stays open, so undoing a later batch first and then this one again works.
create or replace function public.undo_schedule_batch(p_batch_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; b public.batches; bi public.batch_items; sb public.schedule_batches; e public.schedule_edits;
  s public.shifts; v_sid uuid; v_title text; v_reverted integer := 0; v_skipped jsonb := '[]'; v_rows jsonb := '[]';
  v_was text := current_setting('gatsby.quiet_schedule', true); v_q text;
begin
  v_t := public._sched_actor();
  select * into b from public.batches where id = p_batch_id and school_id = v_t.school_id for update;
  if found then
    if b.kind <> 'create_night' then raise exception 'batch_not_found'; end if;
    if b.voided_at is not null then raise exception 'batch_already_undone'; end if;
    -- Whoever cannot plan every shift still standing cannot undo any of it; the batch is voided only once every
    -- item is gone, so a refused item leaves it open for the owner or a retry.
    if exists (select 1 from public.batch_items i join public.shifts x on x.id = (i.before ->> 'shift_id')::uuid
                where i.batch_id = b.id and not public.can('plan', x.event_id)) then
      raise exception 'not_allowed';
    end if;
    for bi in select * from public.batch_items where batch_id = b.id and undo_result is distinct from 'reverted' order by id loop
      v_sid := (bi.before ->> 'shift_id')::uuid;
      begin
        select * into s from public.shifts where id = v_sid for update;
        if not found then
          update public.batch_items set undo_result = 'reverted' where id = bi.id;
          continue;
        end if;
        if exists (select 1 from public.signups where shift_id = s.id) then raise exception 'signed_up_since'; end if;
        delete from public.shifts where id = s.id;
        delete from public.events x where x.id = s.event_id
           and not exists (select 1 from public.shifts y where y.event_id = x.id);
        update public.batch_items set undo_result = 'reverted' where id = bi.id;
        v_reverted := v_reverted + 1;
      exception when others then
        update public.batch_items set undo_result = sqlerrm where id = bi.id;
        v_skipped := v_skipped || jsonb_build_object('id', v_sid, 'reason', sqlerrm);
      end;
    end loop;
    if jsonb_array_length(v_skipped) = 0 then
      update public.batches set voided_at = now(), voided_by = v_t.id, void_reason = 'schedule undo' where id = b.id;
    end if;
    return jsonb_build_object('batch_id', b.id, 'reverted', v_reverted, 'skipped', v_skipped, 'rows', '[]'::jsonb);
  end if;

  select * into sb from public.schedule_batches where id = p_batch_id and school_id = v_t.school_id for update;
  if not found then raise exception 'batch_not_found'; end if;
  if sb.undone_at is not null then raise exception 'batch_already_undone'; end if;
  if coalesce((sb.result ->> 'promoted')::int, 0) > 0 then raise exception 'promoted'; end if;

  for e in select * from public.schedule_edits where batch_id = sb.id and undone_at is null order by id desc loop
    begin
      if e.op = 'edit' then
        select * into s from public.shifts where id = e.shift_id for update;
        if not found then raise exception 'deleted_since'; end if;
        if not public.can('plan', s.event_id) then raise exception 'not_allowed'; end if;
        select title into v_title from public.events where id = s.event_id for update;
        if not public._sched_same(public._sched_snap(s, v_title), e.after) then raise exception 'changed_since'; end if;
        if (e.before ->> 'capacity')::int < s.confirmed_count then raise exception 'below_confirmed'; end if;
        if (e.before ->> 'starts_at')::timestamptz <> s.starts_at
           and exists (select 1 from public.sessions se where se.shift_id = s.id and se.checked_in_at is not null) then
          raise exception 'started';
        end if;
        -- A text still waiting means nobody heard of the move: undo quietly and pull it back. A text that went out
        -- after this batch was made told people the new time, so the restored time is texted too.
        v_q := case
          when exists (select 1 from public.outbound_messages o
                        where o.shift_id = s.id and o.kind = 'shift_changed' and o.status = 'queued') then 'on'
          when exists (select 1 from public.outbound_messages o
                        where o.shift_id = s.id and o.kind = 'shift_changed' and o.status in ('sending', 'sent', 'held')
                          and coalesce(o.sent_at, o.send_after) >= sb.created_at) then 'off'
          else 'on' end;
        perform set_config('gatsby.quiet_schedule', v_q, true);
        if v_q = 'on' then
          update public.outbound_messages set status = 'canceled'
           where shift_id = s.id and kind = 'shift_changed' and status = 'queued';
        end if;
        update public.shifts
           set starts_at = (e.before ->> 'starts_at')::timestamptz, ends_at = (e.before ->> 'ends_at')::timestamptz,
               capacity = (e.before ->> 'capacity')::int, location = e.before ->> 'location'
         where id = s.id;
        update public.events set title = e.before ->> 'title'
         where id = s.event_id and title is distinct from (e.before ->> 'title');
        select * into s from public.shifts where id = e.shift_id;
        v_rows := v_rows || jsonb_build_object('id', s.id, 'updated_at', s.updated_at);

      elsif e.op = 'delete' then
        if exists (select 1 from public.shifts where id = e.shift_id) then raise exception 'exists'; end if;
        if jsonb_typeof(e.before -> 'event') = 'object'
           and not exists (select 1 from public.events where id = (e.before -> 'event' ->> 'id')::uuid) then
          insert into public.events select (jsonb_populate_record(null::public.events, e.before -> 'event')).*;
        end if;
        if not public.can('plan', (e.before -> 'shift' ->> 'event_id')::uuid) then raise exception 'not_allowed'; end if;
        insert into public.shifts select (jsonb_populate_record(null::public.shifts,
          (e.before -> 'shift') || jsonb_build_object('account_code', e.account_code))).*;
        select * into s from public.shifts where id = e.shift_id;
        v_rows := v_rows || jsonb_build_object('id', s.id, 'updated_at', s.updated_at);
      end if;
      update public.schedule_edits set undone_at = now() where id = e.id;
      v_reverted := v_reverted + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', e.shift_id, 'reason', sqlerrm);
    end;
  end loop;
  perform set_config('gatsby.quiet_schedule', coalesce(v_was, ''), true);

  if not exists (select 1 from public.schedule_edits where batch_id = sb.id and undone_at is null) then
    update public.schedule_batches set undone_at = now(), undone_by = v_t.id where id = sb.id;
  end if;
  return jsonb_build_object('batch_id', sb.id, 'reverted', v_reverted, 'skipped', v_skipped, 'rows', v_rows);
end $$;

-- ---------- texts: one per person after a 2 minute settle ----------

-- Quiet (a "Don't text" edit or a quiet undo) pulls back anything still waiting for the shift. Otherwise each
-- confirmed person gets one queued text; the outbox's one-queued-change index upserts, so moves inside the window
-- leave a single text whose send time keeps sliding.
create or replace function public._enqueue_shift_changed(p_shift_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.shifts; ev public.events; sc public.schools; g record;
begin
  if coalesce(current_setting('gatsby.quiet_schedule', true), '') = 'on' then
    update public.outbound_messages set status = 'canceled'
     where shift_id = p_shift_id and kind = 'shift_changed' and status = 'queued';
    return;
  end if;
  select * into s from public.shifts where id = p_shift_id;
  if not found or s.starts_at <= now() then return; end if;
  select * into ev from public.events where id = s.event_id;
  select * into sc from public.schools where id = s.school_id;
  for g in select id, person_id from public.signups
            where shift_id = s.id and state = 'active' and slot = 'confirmed' loop
    perform public._enqueue_sms(g.person_id, 'shift_changed', s.id, g.id,
      public._sms_body('shift_changed', ev.title, s.starts_at, s.ends_at, sc.timezone,
                       coalesce(nullif(s.location, ''), ev.location)),
      s.starts_at, null, now() + interval '2 minutes');
  end loop;
end $$;

-- A promotion caused by a schedule edit follows that edit's texting choice: none when quiet, otherwise it settles for
-- 2 minutes like the change text, so "Don't text" on the toast can still pull it back. Elsewhere it goes as before.
create or replace function public.signups_promoted_text() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.shifts; ev public.events; sc public.schools; v_q text := coalesce(current_setting('gatsby.quiet_schedule', true), '');
begin
  if v_q = 'on' then return null; end if;
  select * into s from public.shifts where id = new.shift_id;
  if s.starts_at <= now() then return null; end if;
  select * into ev from public.events where id = s.event_id;
  select * into sc from public.schools where id = s.school_id;
  perform public._enqueue_sms(new.person_id, 'promoted', s.id, new.id,
    public._sms_body('promoted', ev.title, s.starts_at, s.ends_at, sc.timezone, coalesce(nullif(s.location, ''), ev.location)),
    s.starts_at, null, case when v_q = 'off' then now() + interval '2 minutes' end);
  return null;
end $$;

create or replace function public.shifts_relocated() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public._enqueue_shift_changed(new.id);
  return null;
end $$;
drop trigger if exists shifts_relocated on public.shifts;
create trigger shifts_relocated after update of location on public.shifts
  for each row when (old.location is distinct from new.location and new.starts_at > now())
  execute function public.shifts_relocated();

-- A shift with its own place did not move when the event's place did.
create or replace function public.events_moved() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select id from public.shifts
            where event_id = new.id and starts_at > now() and nullif(location, '') is null loop
    perform public._enqueue_shift_changed(r.id);
  end loop;
  return null;
end $$;

-- "Don't text" on the toast: pulls back every text the batch's edits queued.
create or replace function public.schedule_dont_text(p_batch_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; sb public.schedule_batches; v_n integer;
begin
  v_t := public._sched_actor();
  select * into sb from public.schedule_batches where id = p_batch_id and school_id = v_t.school_id for update;
  if not found then raise exception 'batch_not_found'; end if;
  if exists (select 1 from public.schedule_edits e join public.shifts s on s.id = e.shift_id
              where e.batch_id = sb.id and not public.can('plan', s.event_id)) then
    raise exception 'not_allowed';
  end if;
  update public.outbound_messages set status = 'canceled'
   where status = 'queued'
     and ((kind = 'shift_changed' and shift_id in (select e.shift_id from public.schedule_edits e where e.batch_id = sb.id))
       or (kind = 'promoted' and signup_id in (select (x #>> '{}')::uuid
                                                 from jsonb_array_elements(coalesce(sb.result -> 'promoted_signups', '[]')) x)));
  get diagnostics v_n = row_count;
  update public.schedule_batches set quiet = true where id = sb.id;
  return v_n;
end $$;

-- ---------- reads ----------

-- The calendar's rows for a range of local dates. Overnight shifts that began the evening before are included.
create or replace function public.shifts_between(p_from date, p_to date)
returns table (id uuid, event_id uuid, title text, tag text, location text, own_location boolean,
  starts_at timestamptz, ends_at timestamptz, capacity integer, confirmed_count integer, waitlist_count integer,
  checked_in bigint, audience text, pay text, role_name text, "position" smallint, series_id uuid, series_size bigint,
  cancelled_at timestamptz, clash_count bigint, credit_rule text, updated_at timestamptz, can_edit boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare sc public.schools; v_lo timestamptz; v_hi timestamptz;
begin
  if not public.is_console() then raise exception 'not_console'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'bad_range'; end if;
  select * into sc from public.schools where id = public.current_school_id();
  v_lo := p_from::timestamp at time zone sc.timezone;
  v_hi := (p_to + 1)::timestamp at time zone sc.timezone;
  return query
    with mine as (select m.id from public.my_events('plan') as m(id))
    select s.id, s.event_id, ev.title, ev.tag, coalesce(nullif(s.location, ''), ev.location), nullif(s.location, '') is not null,
           s.starts_at, s.ends_at, s.capacity, s.confirmed_count, s.waitlist_count,
           (select count(*) from public.sessions se where se.shift_id = s.id and se.checked_in_at is not null),
           s.audience, s.pay, s.role_name, s.position, s.series_id,
           case when s.series_id is null then 1::bigint
                else (select count(*) from public.shifts x where x.series_id = s.series_id) end,
           s.cancelled_at,
           (select count(*) from public.signups g where g.shift_id = s.id and g.state = 'active' and g.clash_flagged_at is not null),
           ev.credit_rule, s.updated_at, exists (select 1 from mine where mine.id = s.event_id)
      from public.shifts s
      join public.events ev on ev.id = s.event_id and ev.archived_at is null
     where s.school_id = sc.id
       and s.starts_at >= v_lo - interval '1 day' and s.starts_at < v_hi and s.ends_at > v_lo
     order by s.starts_at, s.position;
end $$;

-- The school's latest schedule changes for the undo list: creations (batches kind create_night) and edits/deletes.
drop function if exists public.schedule_history(integer);
create function public.schedule_history(p_limit integer default 20)
returns table (batch_id uuid, kind text, created_at timestamptz, actor uuid, actor_name text, count integer,
  undone_at timestamptz, quiet boolean, promoted integer)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_console() then raise exception 'not_console'; end if;
  return query
    select h.id, h.kind, h.created_at, h.actor, p.full_name, h.n, h.undone_at, h.quiet, h.promoted
      from (select b.id, 'create'::text as kind, b.created_at, b.created_by as actor,
                   coalesce((b.result ->> 'applied')::int, 0) as n, b.voided_at as undone_at, false as quiet, 0 as promoted
              from public.batches b
             where b.school_id = public.current_school_id() and b.kind = 'create_night'
            union all
            select sb.id, sb.kind, sb.created_at, sb.actor, coalesce((sb.result ->> 'applied')::int, 0), sb.undone_at, sb.quiet,
                   coalesce((sb.result ->> 'promoted')::int, 0)
              from public.schedule_batches sb
             where sb.school_id = public.current_school_id()) h
      left join public.people p on p.id = h.actor
     order by h.created_at desc, h.id
     limit least(greatest(coalesce(p_limit, 20), 1), 100);
end $$;

-- ---------- grants ----------

revoke all on function
  public.shifts_touch(), public._seed_location_presets(uuid), public.schools_seed_location_presets(),
  public.save_location_presets(jsonb), public._sched_actor(), public._sched_open(uuid, text, uuid, uuid),
  public._sched_snap(public.shifts, text), public._sched_same(jsonb, jsonb), public._sched_dates(date[], integer),
  public.create_on_dates(uuid, text, date[], text, jsonb, text, text), public.copy_shifts_to_dates(uuid, uuid[], date[]),
  public.edit_shifts(uuid, jsonb, boolean), public.delete_empty_shifts(uuid, uuid[]), public.undo_schedule_batch(uuid),
  public._enqueue_shift_changed(uuid), public.signups_promoted_text(), public.shifts_relocated(), public.events_moved(), public.schedule_dont_text(uuid),
  public.shifts_between(date, date), public.schedule_history(integer)
  from public, anon, authenticated;
grant execute on function
  public.create_on_dates(uuid, text, date[], text, jsonb, text, text), public.copy_shifts_to_dates(uuid, uuid[], date[]),
  public.edit_shifts(uuid, jsonb, boolean), public.delete_empty_shifts(uuid, uuid[]), public.undo_schedule_batch(uuid),
  public.schedule_dont_text(uuid), public.shifts_between(date, date), public.schedule_history(integer),
  public.save_location_presets(jsonb)
  to authenticated;
