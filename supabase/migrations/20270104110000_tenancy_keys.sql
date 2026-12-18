-- Tenancy and keys (PR A): import keys unique per school, kiosk network ranges admin-only, an inbound text
-- STOP or START that reaches only the person last texted, and the tenancy test's reason to exist.
-- Idempotent; undo_import is deliberately not redefined here (it has no import_key lookup; membership owns it).

-- ===================================================================== 1. import_key is unique per school

drop index if exists public.people_import_key;
drop index if exists public.events_import_key;
drop index if exists public.shifts_import_key;
drop index if exists public.signups_import_key;
drop index if exists public.hours_entries_import_key;
create unique index if not exists people_import_key_school on public.people (school_id, import_key) where import_key is not null;
create unique index if not exists events_import_key_school on public.events (school_id, import_key) where import_key is not null;
create unique index if not exists shifts_import_key_school on public.shifts (school_id, import_key) where import_key is not null;
create unique index if not exists signups_import_key_school on public.signups (school_id, import_key) where import_key is not null;
create unique index if not exists hours_entries_import_key_school on public.hours_entries (school_id, import_key) where import_key is not null;

-- Same body as 20261225100000_sug_import, with every import_key lookup scoped to the run's school.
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
   where not exists (select 1 from public.events w where w.import_key = e ->> 'key' and w.school_id = sc.id)
  on conflict (school_id, import_key) where import_key is not null do nothing;
  get diagnostics v_n = row_count;
  v_rep := v_rep || jsonb_build_object('events', jsonb_build_object(
    'inserted', v_n, 'already_present', jsonb_array_length(coalesce(v_plan -> 'events', '[]')) - v_n));

  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, import_run_id, import_key)
  select ev.id, sc.id, ((s ->> 'starts_local')::timestamp) at time zone sc.timezone,
         ((s ->> 'ends_local')::timestamp) at time zone sc.timezone, (s ->> 'capacity')::integer, r.id, s ->> 'key'
    from jsonb_array_elements(coalesce(v_plan -> 'shifts', '[]')) s
    join public.events ev on ev.import_key = s ->> 'event_key' and ev.school_id = sc.id
   where not exists (select 1 from public.shifts w where w.import_key = s ->> 'key' and w.school_id = sc.id)
  on conflict (school_id, import_key) where import_key is not null do nothing;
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
   where not exists (select 1 from public.signups w where w.import_key = g ->> 'key' and w.school_id = sc.id)
   order by coalesce((g ->> 'overlap_override')::boolean, false), (g ->> 'created_at')::timestamptz
  on conflict (school_id, import_key) where import_key is not null do nothing;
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
    join public.signups gs on gs.import_key = g ->> 'key' and gs.school_id = sc.id
    join public.shifts sh on sh.id = gs.shift_id
    join public.events ev on ev.id = sh.event_id
   where nullif(g ->> 'hours', '') is not null
     and not exists (select 1 from public.hours_entries w where w.import_key = g ->> 'key' and w.school_id = sc.id)
  on conflict (school_id, import_key) where import_key is not null do nothing;
  get diagnostics v_n = row_count;
  v_rep := v_rep || jsonb_build_object('shift_entries', jsonb_build_object('inserted', v_n));

  insert into public.hours_entries (school_id, person_id, kind, hours, reason, effective_at,
                                    created_by, import_run_id, import_key)
  select sc.id, (v_ids ->> (e ->> 'person_key'))::uuid, 'manual', (e ->> 'hours')::numeric, e ->> 'reason',
         ((e ->> 'effective_local')::timestamp) at time zone sc.timezone,
         coalesce((v_ids ->> (e ->> 'assigner_key'))::uuid, v_actor), r.id, e ->> 'key'
    from jsonb_array_elements(coalesce(v_plan -> 'entries', '[]')) e
   where not exists (select 1 from public.hours_entries w where w.import_key = e ->> 'key' and w.school_id = sc.id)
  on conflict (school_id, import_key) where import_key is not null do nothing;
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

-- ===================================================================== 2. network ranges are an admin's call

-- Defense in depth under the schools_update policy: a signed-in (authenticated) caller who is not an admin
-- cannot change network_cidrs, whatever the policy or the column grants later allow. Service role and a
-- direct database session are not signed-in callers and pass.
create or replace function public.schools_network_admin_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.network_cidrs is distinct from old.network_cidrs
     and current_user in ('authenticated', 'anon')
     and not (select public.is_admin()) then
    raise exception 'network_admin_only' using hint = 'Only an admin can change the school network ranges.';
  end if;
  return new;
end $$;

drop trigger if exists schools_network_admin_only on public.schools;
create trigger schools_network_admin_only before update of network_cidrs on public.schools
  for each row execute function public.schools_network_admin_only();

-- ===================================================================== 3. a STOP reaches the person last texted

-- A phone can belong to people in several schools (a parent, a sibling, a shared line). When more than one
-- person holds the number, STOP and START apply only to the person with the newest outbound text or verification code
-- to it in the last 30 days, because that is the text being answered (texts actually sent count before ones still
-- queued). With no text in that window STOP still opts every holder out (the safe side) and
-- START re-opts nobody in (consent is not guessed).
create or replace function public.sms_inbound(p_phone text, p_body text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_w text := upper(btrim(coalesce(p_body, '')));
  v_holders uuid[];
  v_last uuid;
  v_who uuid[];
begin
  select coalesce(array_agg(person_id), '{}') into v_holders from public.person_sms where phone = p_phone;
  if cardinality(v_holders) > 1 then
    select t.person_id into v_last from (
      select m.person_id, (m.status in ('sending', 'sent')) as went, coalesce(m.sent_at, m.created_at) as at
        from public.outbound_messages m where m.person_id = any (v_holders)
      union all
      select c.person_id, true, c.sent_at from public.sms_codes c where c.person_id = any (v_holders) and c.phone = p_phone
    ) t
     where t.at >= now() - interval '30 days'
     order by t.went desc, t.at desc limit 1;
  end if;
  v_who := case when v_last is not null then array[v_last] else v_holders end;

  if v_w in ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT') then
    update public.person_sms set sms_opt_out_at = coalesce(sms_opt_out_at, now()),
           sms_opt_out_source = coalesce(sms_opt_out_source, 'stop_reply')
     where person_id = any (v_who);
    update public.outbound_messages set status = 'canceled', error = 'opted_out'
     where status = 'queued' and person_id = any (v_who);
    return 'stop';
  elsif v_w in ('START', 'YES', 'UNSTOP') then
    if cardinality(v_holders) <= 1 or v_last is not null then
      update public.person_sms set sms_opt_out_at = null, sms_opt_out_source = null,
             phone_confirmed_at = coalesce(phone_confirmed_at, case when sms_opt_in_at is not null then now() end)
       where person_id = any (v_who);
    end if;
    return 'start';
  elsif v_w = 'HELP' then
    return 'help';
  end if;
  return 'other';
end $$;

-- ===================================================================== 4. found by tests/tenancy.sql

-- clear_canvas_override deleted only the caller's school rows but recomputed any school's assignment and person.
create or replace function public.clear_canvas_override(p_assignment uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.canvas_assignments a where a.id = p_assignment and a.school_id = (select public.current_school_id()))
     or not exists (select 1 from public.people p where p.id = p_person and p.school_id = (select public.current_school_id())) then
    return;
  end if;
  delete from public.canvas_overrides where assignment_id = p_assignment and person_id = p_person
     and school_id = (select public.current_school_id());
  perform public._canvas_recompute(p_person, p_assignment);
end $$;

-- Private helpers of the access RPCs were executable by every signed-in caller (the default PUBLIC grant): any login
-- could write an audit row or flip is_officer for a person in another school. Only the SECURITY DEFINER RPCs call them.
revoke execute on function public._access_log(uuid, uuid, uuid, text, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public._sync_officer(uuid) from public, anon, authenticated;
revoke execute on function public._term_end(uuid) from public, anon, authenticated;
