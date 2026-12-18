-- SignUpGenius import and demo purge (ADR 0024). One staged plan is applied in a single
-- transaction, tagged so it can be undone, and locked when spring starts. Nothing here reads
-- a file or calls Canvas: the CLI builds the plan (src/features/import) and stages it.
--
-- Plan (import_runs.plan, version 1). Dates are school wall-clock strings 'YYYY-MM-DD HH24:MI';
-- Postgres converts them with the school's timezone. Person references are people[].key.
--   actor_email                      used when the caller has no person (service role)
--   people[]   key, email, full_name, role (student|staff), status (active|disabled), grade, canvas_user_id, phone
--   links[]    id, resolved          preflight refuses any link card with resolved <> true
--   events[]   key, title, description, location, audience, fixed_hours
--   shifts[]   key, event_key, starts_local, ends_local, capacity
--   signups[]  key, shift_key, person_key, created_at (UTC), reviewed (bool), hours (null for future),
--              assigner_key, club, note, overlap_override (bool)
--   entries[]  key, person_key, hours, reason, effective_local, assigner_key   (grants, kind 'manual')
-- A signup with hours also gets one kind 'shift' ledger entry sharing the signup's key.

create table if not exists public.import_runs (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  school_id uuid not null references public.schools (id) on delete cascade,
  kind text not null check (kind in ('sug', 'purge_demo')),
  source_sha256 text,
  status text not null default 'planned' check (status in ('planned', 'applied', 'locked', 'undone')),
  plan jsonb,
  decisions jsonb not null default '{}',
  report jsonb,
  created_by uuid references public.people (id),
  created_at timestamptz not null default now(),
  applied_at timestamptz,
  locked_at timestamptz,
  undone_at timestamptz,
  undo_reason text
);
create unique index if not exists import_runs_one_apply_per_file on public.import_runs (school_id, source_sha256)
  where status in ('applied', 'locked');

alter table public.import_runs enable row level security;
revoke all on public.import_runs from anon, authenticated;
grant select on public.import_runs to authenticated;
grant all on public.import_runs to service_role;
drop policy if exists import_runs_read on public.import_runs;
create policy import_runs_read on public.import_runs for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());

-- Tag columns: every imported row says which run made it and under which idempotency key.
alter table public.people        add column if not exists import_run_id uuid references public.import_runs (id), add column if not exists import_key text;
alter table public.events        add column if not exists import_run_id uuid references public.import_runs (id), add column if not exists import_key text;
alter table public.shifts        add column if not exists import_run_id uuid references public.import_runs (id), add column if not exists import_key text;
alter table public.signups       add column if not exists import_run_id uuid references public.import_runs (id), add column if not exists import_key text;
alter table public.hours_entries add column if not exists import_run_id uuid references public.import_runs (id), add column if not exists import_key text;
create unique index if not exists people_import_key on public.people (import_key) where import_key is not null;
create unique index if not exists events_import_key on public.events (import_key) where import_key is not null;
create unique index if not exists shifts_import_key on public.shifts (import_key) where import_key is not null;
create unique index if not exists signups_import_key on public.signups (import_key) where import_key is not null;
create unique index if not exists hours_entries_import_key on public.hours_entries (import_key) where import_key is not null;
create index if not exists signups_import_run on public.signups (import_run_id) where import_run_id is not null;
create index if not exists hours_entries_import_run on public.hours_entries (import_run_id) where import_run_id is not null;

alter table public.signups add column if not exists club text, add column if not exists note text;
-- Spec 0021 owns events.audience; this is a no-op when its migration already added it.
alter table public.events add column if not exists audience text not null default 'students'
  check (audience in ('students', 'staff'));

-- ---------- the ledger exception ----------

-- Deletes are allowed only while the import that wrote the row is provisional (undo_import) or for
-- demo rows of .example people (purge_demo). Both set gatsby.ledger_delete for their own transaction.
create or replace function public.hours_entries_immutable() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_flag text := coalesce(current_setting('gatsby.ledger_delete', true), '');
begin
  if tg_op = 'DELETE' then
    if v_flag <> '' and (
         (old.import_run_id is not null and v_flag = old.import_run_id::text)
         or (v_flag = 'demo' and exists (select 1 from public.people p
                                          where p.id = old.person_id and p.email like '%.example'))) then
      return old;
    end if;
    raise exception 'ledger_is_append_only';
  end if;
  if old.voided_at is not null
     or (to_jsonb(new) - 'voided_at' - 'voided_by' - 'void_reason')
        is distinct from (to_jsonb(old) - 'voided_at' - 'voided_by' - 'void_reason') then
    raise exception 'ledger_is_append_only';
  end if;
  return new;
end $$;

-- ---------- helpers ----------

-- Admin or service role. Today every active teacher is an admin; scoped admin (0021) narrows this here.
create or replace function public._import_allowed(p_school uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.role(), '') = 'service_role'
      or (public.is_teacher() and p_school = public.current_school_id())
$$;

-- ---------- apply ----------

create or replace function public.import_apply(p_run uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r public.import_runs;
  sc public.schools;
  v_plan jsonb;
  v_actor uuid;
  v_ids jsonb := '{}';
  v_fall uuid;
  v_n integer;
  v_rep jsonb := '{}';
  v_pre jsonb := '{}';
  x record;
  v_id uuid;
  v_ver jsonb;
  v_t timestamptz;
begin
  select * into r from public.import_runs where id = p_run for update;
  if not found or r.kind <> 'sug' then raise exception 'run_not_found'; end if;
  if not public._import_allowed(r.school_id) then raise exception 'not_an_admin'; end if;
  if r.status not in ('planned', 'applied', 'undone')
     or (r.status = 'undone' and r.report #> '{undo,entries_voided}' is not null) then
    raise exception 'run_not_applicable';
  end if;
  v_plan := r.plan;
  if v_plan is null then raise exception 'plan_missing'; end if;
  select * into sc from public.schools where id = r.school_id;

  -- 0. preflight
  if exists (select 1 from public.import_runs o where o.school_id = r.school_id and o.id <> r.id
              and o.source_sha256 = r.source_sha256 and o.status in ('applied', 'locked')) then
    raise exception 'file_already_applied';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(v_plan -> 'links', '[]')) l
              where coalesce((l ->> 'resolved')::boolean, false) is not true) then
    raise exception 'unresolved_link_card';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(v_plan -> 'people', '[]')) p where p ->> 'role' = 'staff')
     and not exists (select 1 from pg_constraint c
                      where c.conrelid = 'public.people'::regclass and c.contype = 'c'
                        and pg_get_constraintdef(c.oid) ilike '%role%' and pg_get_constraintdef(c.oid) like '%staff%') then
    raise exception 'role_staff_missing';
  end if;
  if not exists (select 1 from public.terms where school_id = sc.id and starts_on <= date '2026-08-01')
     or (select max(ends_on) from public.terms where school_id = sc.id) < date '2027-06-03' then
    raise exception 'terms_missing';
  end if;
  select id into v_fall from public.terms where school_id = sc.id and name = 'Fall 2026';

  v_actor := coalesce(public.current_person_id(),
    (select id from public.people where school_id = sc.id and email = lower(v_plan ->> 'actor_email')));
  if v_actor is null or not exists (select 1 from public.people
        where id = v_actor and school_id = sc.id and status = 'active') then
    raise exception 'actor_not_admin';
  end if;
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_teacher() then
    raise exception 'actor_not_admin';
  end if;

  -- 1-2. people (upsert by school and email: an open_students self-made row is kept as it is)
  v_n := 0;
  for x in select p from jsonb_array_elements(coalesce(v_plan -> 'people', '[]')) p loop
    v_id := (select id from public.people where school_id = sc.id and email = lower(x.p ->> 'email'));
    if v_id is null then
      insert into public.people (school_id, email, full_name, role, status, grade, import_run_id, import_key)
      values (sc.id, lower(x.p ->> 'email'), x.p ->> 'full_name', x.p ->> 'role',
              coalesce(x.p ->> 'status', 'active'), nullif(x.p ->> 'grade', '')::smallint, r.id, x.p ->> 'key')
      returning id into v_id;
      v_n := v_n + 1;
    end if;
    v_ids := v_ids || jsonb_build_object(x.p ->> 'key', v_id);
    if nullif(x.p ->> 'canvas_user_id', '') is not null and x.p ->> 'role' = 'student' then
      insert into public.canvas_links (person_id, school_id, canvas_user_id, matched_by)
      values (v_id, sc.id, (x.p ->> 'canvas_user_id')::bigint, 'email')
      on conflict do nothing;
    end if;
    -- staff numbers prefill unconfirmed; a student phone is never stored
    if x.p ->> 'role' = 'staff' and (x.p ->> 'phone') ~ '^\+[1-9][0-9]{7,14}$' then
      insert into public.person_sms (person_id, phone) values (v_id, x.p ->> 'phone') on conflict do nothing;
    end if;
  end loop;
  v_rep := v_rep || jsonb_build_object('people', jsonb_build_object(
    'inserted', v_n, 'already_present', jsonb_array_length(coalesce(v_plan -> 'people', '[]')) - v_n));

  -- 3. events and shifts
  insert into public.events (school_id, title, description, location, credit_rule, fixed_hours, audience,
                             created_by, import_run_id, import_key)
  select sc.id, e ->> 'title', coalesce(e ->> 'description', ''), coalesce(e ->> 'location', ''), 'fixed',
         (e ->> 'fixed_hours')::numeric, coalesce(e ->> 'audience', 'students'), v_actor, r.id, e ->> 'key'
    from jsonb_array_elements(coalesce(v_plan -> 'events', '[]')) e
   where not exists (select 1 from public.events w where w.import_key = e ->> 'key')
  on conflict (import_key) where import_key is not null do nothing;
  get diagnostics v_n = row_count;
  v_rep := v_rep || jsonb_build_object('events', jsonb_build_object(
    'inserted', v_n, 'already_present', jsonb_array_length(coalesce(v_plan -> 'events', '[]')) - v_n));

  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, import_run_id, import_key)
  select ev.id, sc.id, ((s ->> 'starts_local')::timestamp) at time zone sc.timezone,
         ((s ->> 'ends_local')::timestamp) at time zone sc.timezone, (s ->> 'capacity')::integer, r.id, s ->> 'key'
    from jsonb_array_elements(coalesce(v_plan -> 'shifts', '[]')) s
    join public.events ev on ev.import_key = s ->> 'event_key' and ev.school_id = sc.id
   where not exists (select 1 from public.shifts w where w.import_key = s ->> 'key')
  on conflict (import_key) where import_key is not null do nothing;
  get diagnostics v_n = row_count;
  v_rep := v_rep || jsonb_build_object('shifts', jsonb_build_object(
    'inserted', v_n, 'already_present', jsonb_array_length(coalesce(v_plan -> 'shifts', '[]')) - v_n));

  -- 4-5. signups: ones without an overlap override go first so the guard never meets an unflagged clash
  insert into public.signups (shift_id, person_id, slot, state, review_status, reviewed_by, reviewed_at,
                              created_at, overlap_override_by, overlap_override_reason, club, note,
                              import_run_id, import_key)
  select sh.id, (v_ids ->> (g ->> 'person_key'))::uuid, 'confirmed', 'active',
         case when coalesce((g ->> 'reviewed')::boolean, false) then 'present' else 'pending' end,
         case when coalesce((g ->> 'reviewed')::boolean, false)
              then coalesce((v_ids ->> (g ->> 'assigner_key'))::uuid, v_actor) end,
         case when coalesce((g ->> 'reviewed')::boolean, false) then sh.ends_at end,
         (g ->> 'created_at')::timestamptz,
         case when coalesce((g ->> 'overlap_override')::boolean, false) then v_actor end,
         case when coalesce((g ->> 'overlap_override')::boolean, false) then 'SignUpGenius history' end,
         nullif(g ->> 'club', ''), nullif(g ->> 'note', ''), r.id, g ->> 'key'
    from jsonb_array_elements(coalesce(v_plan -> 'signups', '[]')) g
    join public.shifts sh on sh.import_key = g ->> 'shift_key' and sh.school_id = sc.id
   where not exists (select 1 from public.signups w where w.import_key = g ->> 'key')
   order by coalesce((g ->> 'overlap_override')::boolean, false), (g ->> 'created_at')::timestamptz
  on conflict (import_key) where import_key is not null do nothing;
  get diagnostics v_n = row_count;
  v_rep := v_rep || jsonb_build_object('signups', jsonb_build_object(
    'inserted', v_n, 'already_present', jsonb_array_length(coalesce(v_plan -> 'signups', '[]')) - v_n));

  -- fall history: one shift entry per credited signup, then the grants
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, signup_id, effective_at,
                                    created_by, created_at, import_run_id, import_key)
  select sc.id, gs.person_id, 'shift', (g ->> 'hours')::numeric, ev.title, gs.id, sh.ends_at,
         coalesce((v_ids ->> (g ->> 'assigner_key'))::uuid, v_actor),
         greatest(sh.ends_at, gs.created_at), r.id, g ->> 'key'
    from jsonb_array_elements(coalesce(v_plan -> 'signups', '[]')) g
    join public.signups gs on gs.import_key = g ->> 'key'
    join public.shifts sh on sh.id = gs.shift_id
    join public.events ev on ev.id = sh.event_id
   where nullif(g ->> 'hours', '') is not null
     and not exists (select 1 from public.hours_entries w where w.import_key = g ->> 'key')
  on conflict (import_key) where import_key is not null do nothing;
  get diagnostics v_n = row_count;
  v_rep := v_rep || jsonb_build_object('shift_entries', jsonb_build_object('inserted', v_n));

  insert into public.hours_entries (school_id, person_id, kind, hours, reason, effective_at,
                                    created_by, import_run_id, import_key)
  select sc.id, (v_ids ->> (e ->> 'person_key'))::uuid, 'manual', (e ->> 'hours')::numeric, e ->> 'reason',
         ((e ->> 'effective_local')::timestamp) at time zone sc.timezone,
         coalesce((v_ids ->> (e ->> 'assigner_key'))::uuid, v_actor), r.id, e ->> 'key'
    from jsonb_array_elements(coalesce(v_plan -> 'entries', '[]')) e
   where not exists (select 1 from public.hours_entries w where w.import_key = e ->> 'key')
  on conflict (import_key) where import_key is not null do nothing;
  get diagnostics v_n = row_count;
  v_rep := v_rep || jsonb_build_object('grant_entries', jsonb_build_object(
    'inserted', v_n, 'already_present', jsonb_array_length(coalesce(v_plan -> 'entries', '[]')) - v_n));

  -- 6. verification
  v_t := clock_timestamp();
  v_ver := jsonb_build_object(
    'demo_people', (select count(*) from public.people where school_id = sc.id and email like '%.example'),
    'students', (select count(*) from public.people where school_id = sc.id and role = 'student'),
    'students_disabled', (select count(*) from public.people where school_id = sc.id and role = 'student' and status = 'disabled'),
    'canvas_links', (select count(*) from public.canvas_links where school_id = sc.id),
    'student_phones', (select count(*) from public.person_sms s join public.people p on p.id = s.person_id
                        where p.school_id = sc.id and p.role = 'student'),
    'fall_hours_imported', (select coalesce(sum(hours), 0) from public.hours_entries
                             where import_run_id = r.id and voided_at is null and term_id = v_fall),
    'hours_mismatch', (select coalesce(jsonb_agg(m.person_id), '[]') from (
        select coalesce(pl.person_id, led.person_id) as person_id
          from (select (v_ids ->> k)::uuid as person_id, sum(h) as h from (
                  select g ->> 'person_key' as k, coalesce(nullif(g ->> 'hours', '')::numeric, 0) as h
                    from jsonb_array_elements(coalesce(v_plan -> 'signups', '[]')) g
                  union all select e ->> 'person_key', (e ->> 'hours')::numeric
                    from jsonb_array_elements(coalesce(v_plan -> 'entries', '[]')) e) z group by k) pl
          full join (select person_id, sum(hours) as h from public.hours_entries
                      where import_run_id = r.id and voided_at is null group by person_id) led
            on led.person_id = pl.person_id
         where coalesce(pl.h, 0) <> coalesce(led.h, 0)) m),
    'rows_missing_tag', (select (select count(*) from public.signups where import_run_id = r.id and import_key is null)
                              + (select count(*) from public.hours_entries where import_run_id = r.id and import_key is null)),
    'overrides', (select count(*) from public.signups where import_run_id = r.id and overlap_override_by is not null),
    'over_capacity', (select count(*) from public.shifts where import_run_id = r.id and confirmed_count > capacity),
    'future_active_signups', (select count(*) from public.signups g join public.shifts s on s.id = g.shift_id
                               where g.import_run_id = r.id and g.state = 'active' and s.starts_at > now()),
    'canvas_pushes_since', (select count(*) from public.canvas_pushes where queued_at >= now()),
    'entries_outside_fall', (select count(*) from public.hours_entries
                              where import_run_id = r.id and term_id is distinct from v_fall
                                and effective_at < (select starts_on from public.terms where id = public.term_for(sc.id))),
    'grants_with_signup', (select count(*) from public.hours_entries
                            where import_run_id = r.id and kind = 'manual' and signup_id is not null));
  v_rep := v_rep || jsonb_build_object('verification', v_ver);

  -- staff numbers now live only in person_sms
  update public.import_runs
     set status = 'applied', applied_at = now(), undone_at = null, undo_reason = null, created_by = coalesce(created_by, v_actor),
         report = v_rep || case when r.status = 'undone'
                                then jsonb_build_object('previous_undo', jsonb_build_object('at', r.undone_at, 'reason', r.undo_reason))
                                else '{}'::jsonb end,
         plan = jsonb_set(plan, '{people}', coalesce((select jsonb_agg(p - 'phone')
                  from jsonb_array_elements(plan -> 'people') p), '[]'))
   where id = r.id;
  return v_rep;
end $$;

-- Pham's answers on the review screen; only while the run is still planned.
create or replace function public.import_stage(p_run uuid, p_decisions jsonb, p_plan jsonb default null)
returns public.import_runs
language plpgsql security definer set search_path = '' as $$
declare r public.import_runs;
begin
  select * into r from public.import_runs where id = p_run for update;
  if not found or r.kind <> 'sug' then raise exception 'run_not_found'; end if;
  if not public._import_allowed(r.school_id) then raise exception 'not_an_admin'; end if;
  if r.status <> 'planned' then raise exception 'run_not_planned'; end if;
  update public.import_runs set decisions = coalesce(p_decisions, decisions), plan = coalesce(p_plan, plan)
   where id = r.id returning * into r;
  return r;
end $$;

-- ---------- undo ----------

-- Why an applied run cannot be deleted any more. Empty object means it can.
create or replace function public._import_blockers(p_run uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_strip_nulls(jsonb_build_object(
    'voided_entries', nullif((select count(*) from public.hours_entries where import_run_id = p_run and voided_at is not null), 0),
    'changed_signups', nullif((select count(*) from public.signups g join public.import_runs r on r.id = g.import_run_id
                                where g.import_run_id = p_run and g.updated_at > r.applied_at), 0),
    'sent_pushes', nullif((select count(*) from public.canvas_pushes cp
                            where cp.status in ('sending', 'sent') and cp.person_id in
                              (select id from public.people where import_run_id = p_run)), 0),
    'sent_texts', nullif((select count(*) from public.outbound_messages m
                           where m.status in ('sending', 'sent') and m.signup_id in
                             (select id from public.signups where import_run_id = p_run)), 0),
    'sessions', nullif((select count(*) from public.sessions se where se.signup_id in
                          (select id from public.signups where import_run_id = p_run)), 0),
    'other_entries', nullif((select count(*) from public.hours_entries h
                              where h.import_run_id is distinct from p_run and h.signup_id in
                                (select id from public.signups where import_run_id = p_run)), 0),
    'requests', nullif((select count(*) from public.hours_requests q where q.signup_id in
                          (select id from public.signups where import_run_id = p_run)), 0))), '{}'::jsonb)
$$;

create or replace function public.undo_import(p_run uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r public.import_runs;
  v_actor uuid := public.current_person_id();
  v_bl jsonb;
  v_res jsonb := '{}';
  v_n integer;
  x record;
begin
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  select * into r from public.import_runs where id = p_run for update;
  if not found or r.kind <> 'sug' then raise exception 'run_not_found'; end if;
  if not public._import_allowed(r.school_id) then raise exception 'not_an_admin'; end if;
  if r.status not in ('applied', 'locked') then raise exception 'run_not_applied'; end if;

  if r.status = 'applied' then
    v_bl := public._import_blockers(r.id);
    if v_bl <> '{}'::jsonb then raise exception 'undo_blocked' using detail = v_bl::text; end if;

    perform set_config('gatsby.ledger_delete', r.id::text, true);
    delete from public.hours_entries where import_run_id = r.id;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('entries', v_n);
    perform set_config('gatsby.ledger_delete', '', true);

    delete from public.outbound_messages where signup_id in (select id from public.signups where import_run_id = r.id);
    delete from public.signups where import_run_id = r.id;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('signups', v_n);
    delete from public.shifts where import_run_id = r.id;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('shifts', v_n);
    delete from public.events where import_run_id = r.id;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('events', v_n);

    -- people the run made and nobody has signed in as go; the rest keep their row and lose the tag
    v_n := 0;
    for x in select id, auth_user_id from public.people where import_run_id = r.id loop
      if x.auth_user_id is null then
        begin
          delete from public.people where id = x.id;
          v_n := v_n + 1;
          continue;
        exception when foreign_key_violation then
          null;
        end;
      end if;
      update public.people set import_run_id = null, import_key = null where id = x.id;
    end loop;
    v_res := v_res || jsonb_build_object('people', v_n);
  else
    update public.hours_entries
       set voided_at = now(), voided_by = v_actor, void_reason = 'import undone: ' || trim(p_reason)
     where import_run_id = r.id and voided_at is null;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('entries_voided', v_n);
    v_n := 0;
    for x in select g.id from public.signups g join public.shifts s on s.id = g.shift_id
              where g.import_run_id = r.id and g.state = 'active' and s.starts_at > now() order by g.id loop
      perform public._remove_signup(x.id, 'import undone: ' || trim(p_reason), v_actor);
      v_n := v_n + 1;
    end loop;
    v_res := v_res || jsonb_build_object('future_signups_removed', v_n);
  end if;

  update public.import_runs set status = 'undone', undone_at = now(), undo_reason = trim(p_reason),
         report = coalesce(report, '{}') || jsonb_build_object('undo', v_res)
   where id = r.id;
  return v_res;
end $$;

-- ---------- lock ----------

create or replace function public.lock_import(p_run uuid) returns public.import_runs
language plpgsql security definer set search_path = '' as $$
declare r public.import_runs;
begin
  select * into r from public.import_runs where id = p_run for update;
  if not found or r.kind <> 'sug' then raise exception 'run_not_found'; end if;
  if not public._import_allowed(r.school_id) then raise exception 'not_an_admin'; end if;
  if r.status <> 'applied' then raise exception 'run_not_applied'; end if;
  update public.import_runs set status = 'locked', locked_at = now() where id = r.id returning * into r;
  return r;
end $$;

-- 2027-01-05 00:00 PT: every applied run locks, then the job removes itself.
create or replace function public._import_lock_due() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer := 0;
begin
  if now() < timestamptz '2027-01-05 08:00:00+00' then return 0; end if;
  update public.import_runs set status = 'locked', locked_at = now() where kind = 'sug' and status = 'applied';
  get diagnostics v_n = row_count;
  perform cron.unschedule('import-lock');
  return v_n;
end $$;

do $cron$
begin
  if not exists (select 1 from cron.job where jobname = 'import-lock') then
    perform cron.schedule('import-lock', '0 8 5 1 *', 'select public._import_lock_due()');
  end if;
end $cron$;

-- ---------- demo purge ----------

-- Removes the invented people (.example addresses) and everything reachable from them, nothing else.
-- p_dry_run counts only. Each delete must match its count or the whole purge rolls back.
create or replace function public.purge_demo(p_dry_run boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_p uuid[]; v_e uuid[]; v_s uuid[]; v_g uuid[]; v_h uuid[];
  v_c jsonb := '{}';
  v_d jsonb := '{}';
  v_n integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' and current_setting('role', true) not in ('postgres', 'none', '') then
    raise exception 'service_role_only';
  end if;

  select array_agg(id), min(school_id::text)::uuid into v_p, v_school from public.people where email like '%.example';
  if v_p is null then return jsonb_build_object('people', 0); end if;
  select coalesce(array_agg(id), '{}') into v_e from public.events where created_by = any (v_p);
  select coalesce(array_agg(id), '{}') into v_s from public.shifts where event_id = any (v_e);
  select coalesce(array_agg(id), '{}') into v_g from public.signups where shift_id = any (v_s) or person_id = any (v_p);

  if exists (select 1 from public.signups where shift_id = any (v_s) and person_id <> all (v_p))
     or exists (select 1 from public.sessions where shift_id = any (v_s) and person_id <> all (v_p))
     or exists (select 1 from public.hours_entries where signup_id = any (v_g) and person_id <> all (v_p)) then
    raise exception 'demo_has_real_activity';
  end if;
  select coalesce(array_agg(id), '{}') into v_h from public.hours_entries
   where person_id = any (v_p) or signup_id = any (v_g);

  v_c := jsonb_build_object(
    'batches', (select count(*) from public.batches where created_by = any (v_p)),
    'canvas_pushes', (select count(*) from public.canvas_pushes where person_id = any (v_p)),
    'outbound_messages', (select count(*) from public.outbound_messages
                           where person_id = any (v_p) or signup_id = any (v_g) or shift_id = any (v_s) or created_by = any (v_p)),
    'officer_actions', (select count(*) from public.officer_actions
                         where actor_id = any (v_p) or person_id = any (v_p) or shift_id = any (v_s) or signup_id = any (v_g)),
    'hours_entries', coalesce(array_length(v_h, 1), 0),
    'sessions', (select count(*) from public.sessions where person_id = any (v_p) or shift_id = any (v_s)),
    'hours_requests', (select count(*) from public.hours_requests where person_id = any (v_p) or signup_id = any (v_g)),
    'signups', coalesce(array_length(v_g, 1), 0),
    'shifts', coalesce(array_length(v_s, 1), 0),
    'events', coalesce(array_length(v_e, 1), 0),
    'people', array_length(v_p, 1));
  if p_dry_run then return v_c; end if;

  delete from public.batch_items where signup_id = any (v_g) or entry_id = any (v_h)
     or batch_id in (select id from public.batches where created_by = any (v_p));
  delete from public.batches where created_by = any (v_p);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('batches', v_n);
  -- term-wide Canvas config stays; only its fake author goes
  update public.canvas_assignments set created_by = null where created_by = any (v_p);
  delete from public.canvas_pushes where person_id = any (v_p);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('canvas_pushes', v_n);
  delete from public.outbound_messages
   where person_id = any (v_p) or signup_id = any (v_g) or shift_id = any (v_s) or created_by = any (v_p);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('outbound_messages', v_n);
  delete from public.officer_actions
   where actor_id = any (v_p) or person_id = any (v_p) or shift_id = any (v_s) or signup_id = any (v_g);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('officer_actions', v_n);

  perform set_config('gatsby.ledger_delete', 'demo', true);
  delete from public.hours_entries where id = any (v_h);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('hours_entries', v_n);
  perform set_config('gatsby.ledger_delete', '', true);

  delete from public.sessions where person_id = any (v_p) or shift_id = any (v_s);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('sessions', v_n);
  delete from public.hours_requests where person_id = any (v_p) or signup_id = any (v_g);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('hours_requests', v_n);
  delete from public.signups where id = any (v_g);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('signups', v_n);
  delete from public.shifts where id = any (v_s);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('shifts', v_n);
  delete from public.events where id = any (v_e);
  get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('events', v_n);
  begin
    delete from public.people where id = any (v_p);
    get diagnostics v_n = row_count; v_d := v_d || jsonb_build_object('people', v_n);
  exception when foreign_key_violation then
    raise exception 'demo_still_referenced';
  end;

  if v_d <> v_c then raise exception 'purge_count_mismatch' using detail = jsonb_build_object('counted', v_c, 'deleted', v_d)::text; end if;
  insert into public.import_runs (school_id, kind, status, report, applied_at)
  values (v_school, 'purge_demo', 'applied', v_d, now());
  return v_d;
end $$;

-- ---------- grants ----------

revoke all on function
  public.hours_entries_immutable(), public._import_allowed(uuid),
  public.import_apply(uuid), public.import_stage(uuid, jsonb, jsonb), public._import_blockers(uuid),
  public.undo_import(uuid, text), public.lock_import(uuid), public._import_lock_due(), public.purge_demo(boolean)
  from public, anon, authenticated;
grant execute on function public.import_apply(uuid), public.import_stage(uuid, jsonb, jsonb),
  public.undo_import(uuid, text), public.lock_import(uuid) to authenticated, service_role;
grant execute on function public.purge_demo(boolean) to service_role;
