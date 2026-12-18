-- Row level security and grants. Reads go through RLS; every write that protects a
-- count or a credit goes through a function above. Nothing is readable by anon.

alter table public.schools enable row level security;
alter table public.people enable row level security;
alter table public.events enable row level security;
alter table public.shifts enable row level security;
alter table public.shift_secrets enable row level security;
alter table public.signups enable row level security;
alter table public.sessions enable row level security;
alter table public.hours_requests enable row level security;
alter table public.hours_entries enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

grant select on public.schools, public.people, public.events, public.shifts, public.shift_secrets,
  public.signups, public.sessions, public.hours_requests, public.hours_entries, public.person_hours
  to authenticated;

-- Direct teacher writes: planning data and roster upkeep. Counts, roles' links and the ledger are not writable here.
grant insert (school_id, title, description, location, credit_rule, fixed_hours, drop_in, created_by),
      update (title, description, location, credit_rule, fixed_hours, drop_in, archived_at)
  on public.events to authenticated;
grant insert (event_id, school_id, starts_at, ends_at, capacity, grades, publish_at, close_minutes_before, qr_enabled, series_id),
      update (starts_at, ends_at, capacity, grades, publish_at, close_minutes_before, qr_enabled)
  on public.shifts to authenticated;
grant insert (school_id, email, full_name, role, status, grade),
      update (email, full_name, role, status, grade)
  on public.people to authenticated;
grant update (name, hours_goal, grades, bell_schedule, no_school_dates, branding, checkin_opens_minutes)
  on public.schools to authenticated;

-- Policies
create policy schools_read on public.schools for select to authenticated
  using (id = public.current_school_id());
create policy schools_update on public.schools for update to authenticated
  using (public.is_teacher() and id = public.current_school_id())
  with check (id = public.current_school_id());

create policy people_read on public.people for select to authenticated
  using (auth_user_id = auth.uid() or (public.is_teacher() and school_id = public.current_school_id()));
create policy people_insert on public.people for insert to authenticated
  with check (public.is_teacher() and school_id = public.current_school_id());
create policy people_update on public.people for update to authenticated
  using (public.is_teacher() and school_id = public.current_school_id())
  with check (school_id = public.current_school_id());

create policy events_read on public.events for select to authenticated
  using (school_id = public.current_school_id() and (archived_at is null or public.is_teacher()));
create policy events_insert on public.events for insert to authenticated
  with check (public.is_teacher() and school_id = public.current_school_id());
create policy events_update on public.events for update to authenticated
  using (public.is_teacher() and school_id = public.current_school_id())
  with check (school_id = public.current_school_id());

create policy shifts_read on public.shifts for select to authenticated
  using (school_id = public.current_school_id()
         and (public.is_teacher() or (publish_at is null or publish_at <= now())));
create policy shifts_insert on public.shifts for insert to authenticated
  with check (public.is_teacher() and school_id = public.current_school_id());
create policy shifts_update on public.shifts for update to authenticated
  using (public.is_teacher() and school_id = public.current_school_id())
  with check (school_id = public.current_school_id());

create policy shift_secrets_read on public.shift_secrets for select to authenticated
  using (public.is_teacher() and exists (
    select 1 from public.shifts s where s.id = shift_id and s.school_id = public.current_school_id()));

create policy signups_read on public.signups for select to authenticated
  using (person_id = public.current_person_id()
         or (public.is_teacher() and exists (
              select 1 from public.shifts s where s.id = shift_id and s.school_id = public.current_school_id())));
create policy sessions_read on public.sessions for select to authenticated
  using (person_id = public.current_person_id()
         or (public.is_teacher() and exists (
              select 1 from public.shifts s where s.id = shift_id and s.school_id = public.current_school_id())));
create policy hours_requests_read on public.hours_requests for select to authenticated
  using (person_id = public.current_person_id()
         or (public.is_teacher() and school_id = public.current_school_id()));
create policy hours_entries_read on public.hours_entries for select to authenticated
  using (person_id = public.current_person_id()
         or (public.is_teacher() and school_id = public.current_school_id()));

-- Callable API. Internal helpers (names starting with an underscore) and trigger functions stay private.
grant execute on function
  public.current_person_id(), public.current_school_id(), public.is_teacher(), public.claim_person(),
  public.sign_up(uuid, uuid), public.cancel_signup(uuid),
  public.teacher_add_signup(uuid, uuid, boolean, text), public.remove_signup(uuid),
  public.generate_shifts(uuid, date, date, smallint[], time, time, integer),
  public.kiosk_code(uuid), public.check_in(uuid, text, text), public.check_out(uuid, text),
  public.teacher_set_session(uuid, timestamptz, timestamptz, text),
  public.review_signup(uuid, boolean), public.adjust_hours(uuid, numeric, text),
  public.void_hours_entry(uuid, text), public.request_hours(numeric, text),
  public.review_hours_request(uuid, boolean, text), public.leaderboard(smallint)
  to authenticated;

-- Close forgotten check-outs every five minutes.
create extension if not exists pg_cron;
select cron.schedule('close-stale-sessions', '*/5 * * * *', 'select public.close_stale_sessions()');
