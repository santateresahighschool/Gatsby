-- Offboarding and retention (ADR 0050).
-- Spec: delete one person or one whole school on request, keep every audit row by detaching the actor instead of
-- destroying it, age out operational data on a fixed schedule, strip PII from imported plans, and keep a phone
-- number only for someone who opted in. Everything here is idempotent and safe to re-run.
--
-- Callable by the service role only: delete_person, offboard_school, sweep_retention. Nothing is exposed to users.

-- ============================================================================ 1. actor columns may be null

-- Offboarding a staff member must not destroy the audit rows they acted in, so the actor is set to null instead.
-- Dropping NOT NULL is a no-op when it is already dropped.
alter table public.access_grants alter column granted_by drop not null;
alter table public.batches alter column created_by drop not null;
alter table public.canvas_overrides alter column set_by drop not null;
alter table public.canvas_push_batches alter column created_by drop not null;
alter table public.door_scans alter column actor_id drop not null;
alter table public.officer_actions alter column actor_id drop not null;
alter table public.paper_scans alter column scanned_by drop not null;
alter table public.schedule_batches alter column actor drop not null;
alter table public.schedule_edits alter column actor drop not null;

-- Two checks tied an actor column to its timestamp; a removed person leaves the timestamp and a null actor.
alter table public.batches drop constraint if exists batches_void_complete;
alter table public.batches add constraint batches_void_complete
  check ((voided_by is null or voided_at is not null) and (voided_at is null) = (void_reason is null));
alter table public.shifts drop constraint if exists shifts_closed_has_actor;
alter table public.shifts add constraint shifts_closed_has_actor check (closed_by is null or closed_at is not null);

-- ============================================================================ 2. ledger trigger

-- Same guard as the SUG import migration (deletes only for a provisional import run or demo rows), plus one door for
-- offboarding: with gatsby.ledger_delete = 'offboard' a row may be deleted, and may be updated when only the actor
-- columns (created_by, voided_by) change. Every other update is still refused.
create or replace function public.hours_entries_immutable() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_flag text := coalesce(current_setting('gatsby.ledger_delete', true), '');
begin
  if v_flag = 'offboard' then
    if tg_op = 'DELETE' then return old; end if;
    if (to_jsonb(new) - 'created_by' - 'voided_by') = (to_jsonb(old) - 'created_by' - 'voided_by') then
      return new;
    end if;
  end if;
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

-- ============================================================================ 3. access_log trigger

-- Updates stay forbidden. A delete is allowed only while an offboarding RPC has set gatsby.offboarding = 'on'
-- for its own transaction (the RPC resets the flag before it returns).
create or replace function public.access_log_append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('gatsby.offboarding', true), '') = 'on' then
    return old;
  end if;
  raise exception 'access_log_append_only';
end $$;

-- ============================================================================ 4. guard

-- The service role, or the database owner with no JWT at all (a migration or the SQL editor). Anyone else is refused
-- even if a grant slips in later.
create or replace function public._offboard_guard() returns void
language plpgsql stable security definer set search_path = '' as $$
declare v_role text := coalesce(auth.role(), '');
begin
  if v_role = 'service_role' then return; end if;
  if coalesce(nullif(v_role, ''), 'none') = 'none'
     and coalesce(current_setting('role', true), '') in ('postgres', 'none', '') then
    return;
  end if;
  raise exception 'service_role_only';
end $$;

-- ============================================================================ 5. delete_person

-- Deletes one person and everything that is about them. Rows they only acted in (events they made, batches they
-- ran, grants they gave, ledger rows they created) survive with the actor set to null. A dry run does all of it,
-- returns the exact counts, and rolls everything back.
create or replace function public.delete_person(p_id uuid, p_dry_run boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_person public.people;
  v_p uuid[];
  v_g uuid[];
  v_h uuid[];
  v_mauth uuid[] := '{}';
  v_c jsonb := '{}';
  v_n bigint;
  v_det text;
  v_detached bigint := 0;
  r record;
begin
  perform public._offboard_guard();
  select * into v_person from public.people where id = p_id;
  if not found then raise exception 'person_not_found'; end if;

  perform set_config('gatsby.offboarding', 'on', true);
  perform set_config('gatsby.ledger_delete', 'offboard', true);
  v_p := array[p_id];

  begin
    select coalesce(array_agg(id), '{}') into v_g from public.signups where person_id = p_id;
    select coalesce(array_agg(id), '{}') into v_h from public.hours_entries
     where person_id = any(v_p) or signup_id = any(v_g);

    -- rows about the person, children first ($1 people, $2 signups, $3 ledger entries)
    for r in select * from (values
      ('batch_items',        'signup_id = any($2) or entry_id = any($3)'),
      ('checkout_proposals', 'person_id = any($1) or signup_id = any($2)'),
      ('hours_entries',      'id = any($3)'),
      ('hours_requests',     'person_id = any($1) or signup_id = any($2)'),
      ('officer_actions',    'person_id = any($1) or signup_id = any($2)'),
      ('outbound_messages',  'person_id = any($1) or signup_id = any($2)'),
      ('sessions',           'person_id = any($1) or signup_id = any($2)'),
      ('staff_alerts',       'person_id = any($1) or signup_id = any($2)'),
      ('signups',            'id = any($2)'),
      ('scan_attempts',      'person_id = any($1)'),
      ('sign_in_attempts',   'email = lower($4)'),
      ('access_log',         'target_id = any($1)'),
      ('door_scans',         'result #>> ''{person,id}'' = any(select x::text from unnest($1) x)')
    ) t (tbl, cond) loop
      execute format('delete from public.%I where %s', r.tbl, r.cond) using v_p, v_g, v_h, v_person.email;
      get diagnostics v_n = row_count;
      v_c := v_c || jsonb_build_object(r.tbl, v_n);
    end loop;

    -- rows that go with the person when the people row is deleted; counted first
    for r in select tbl from (values
      ('person_sms'), ('push_subscriptions'), ('sms_codes'), ('canvas_links'), ('pass_seeds'),
      ('access_grants'), ('canvas_pushes'), ('canvas_overrides'), ('memberships')
    ) t (tbl) loop
      continue when to_regclass('public.' || r.tbl) is null;
      execute format('select count(*) from public.%I where person_id = any($1)', r.tbl) into v_n using v_p;
      v_c := v_c || jsonb_build_object(r.tbl, v_n);
    end loop;
    select coalesce(array_agg(auth_user_id), '{}') into v_mauth from public.memberships where person_id = any(v_p);
    if to_regclass('public.memberships') is not null then
      execute 'delete from public.memberships where person_id = any($1)' using v_p;
    end if;

    -- every other reference to the person is an actor column: keep the row, drop the name
    for r in select * from (values
      ('access_grants', 'granted_by'), ('access_grants', 'revoked_by'),
      ('batches', 'created_by'), ('batches', 'voided_by'),
      ('canvas_assignments', 'created_by'), ('canvas_overrides', 'set_by'), ('canvas_push_batches', 'created_by'),
      ('checkout_proposals', 'decided_by'), ('door_scans', 'actor_id'), ('events', 'created_by'),
      ('hours_entries', 'created_by'), ('hours_entries', 'voided_by'), ('hours_requests', 'reviewed_by'),
      ('import_runs', 'created_by'), ('join_links', 'created_by'), ('kiosk_devices', 'paired_by'), ('kiosk_pairings', 'created_by'),
      ('officer_actions', 'actor_id'), ('officer_actions', 'reviewed_by'), ('outbound_messages', 'created_by'),
      ('paper_scans', 'scanned_by'), ('people', 'officer_by'), ('scan_tickets', 'redeemed_by'),
      ('schedule_batches', 'actor'), ('schedule_batches', 'undone_by'), ('schedule_edits', 'actor'),
      ('sessions', 'attention_cleared_by'), ('shift_templates', 'created_by'), ('shifts', 'closed_by'),
      ('signups', 'overlap_override_by'), ('signups', 'removed_by'), ('signups', 'reviewed_by'),
      ('staff_alerts', 'seen_by')
    ) t (tbl, col) loop
      execute format('update public.%I set %I = null where %I = any($1)', r.tbl, r.col, r.col) using v_p;
      get diagnostics v_n = row_count;
      v_detached := v_detached + v_n;
    end loop;
    v_c := v_c || jsonb_build_object('detached', v_detached);

    -- the person's email in any import plan
    update public.import_runs
       set plan = jsonb_set(plan, '{people}', coalesce((
             select jsonb_agg(e) from jsonb_array_elements(plan -> 'people') e
              where lower(coalesce(e ->> 'email', '')) <> lower(v_person.email)), '[]'))
     where school_id = v_person.school_id and jsonb_typeof(plan -> 'people') = 'array'
       and exists (select 1 from jsonb_array_elements(plan -> 'people') e
                    where lower(coalesce(e ->> 'email', '')) = lower(v_person.email));
    get diagnostics v_n = row_count;
    v_c := v_c || jsonb_build_object('import_plans', v_n);

    begin
      delete from public.people where id = p_id;
    exception when foreign_key_violation then
      get stacked diagnostics v_det = pg_exception_detail;
      raise exception 'person_still_referenced' using detail = v_det;
    end;
    v_c := v_c || jsonb_build_object('people', 1);

    -- the login goes too, unless another person or membership still uses it (a login can reach several schools)
    delete from auth.users u
     where u.id = any(array_remove(array[v_person.auth_user_id] || v_mauth, null))
       and not exists (select 1 from public.people where auth_user_id = u.id)
       and not exists (select 1 from public.memberships where auth_user_id = u.id);
    get diagnostics v_n = row_count;
    v_c := v_c || jsonb_build_object('auth_users', v_n);

    if p_dry_run then raise exception 'dry_run' using detail = v_c::text; end if;
  exception when others then
    get stacked diagnostics v_det = pg_exception_detail;
    if sqlerrm = 'dry_run' then
      v_c := v_det::jsonb;
    else
      raise;
    end if;
  end;

  perform set_config('gatsby.offboarding', '', true);
  perform set_config('gatsby.ledger_delete', '', true);
  return jsonb_build_object('dry_run', p_dry_run, 'counts', v_c);
end $$;

-- ============================================================================ 6. offboard_school

-- Deletes a whole school: every person, event, shift, hour, text and audit row in it, then the school itself.
create or replace function public.offboard_school(p_id uuid, p_dry_run boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_p uuid[];
  v_emails text[];
  v_auth uuid[];
  v_c jsonb := '{}';
  v_n bigint;
  v_det text;
  r record;
begin
  perform public._offboard_guard();
  if not exists (select 1 from public.schools where id = p_id) then raise exception 'school_not_found'; end if;

  perform set_config('gatsby.offboarding', 'on', true);
  perform set_config('gatsby.ledger_delete', 'offboard', true);

  begin
    select coalesce(array_agg(id), '{}'), coalesce(array_agg(lower(email)), '{}'),
           coalesce(array_agg(auth_user_id) filter (where auth_user_id is not null), '{}')
      into v_p, v_emails, v_auth from public.people where school_id = p_id;
    v_auth := v_auth || coalesce((select array_agg(auth_user_id) from public.memberships where school_id = p_id), '{}');

    -- rows that go with the people when their rows are deleted; counted first
    for r in select tbl from (values
      ('person_sms'), ('push_subscriptions'), ('sms_codes'), ('canvas_links'), ('pass_seeds'), ('memberships')
    ) t (tbl) loop
      continue when to_regclass('public.' || r.tbl) is null;
      execute format('select count(*) from public.%I where person_id = any($1)', r.tbl) into v_n using v_p;
      v_c := v_c || jsonb_build_object(r.tbl, v_n);
    end loop;
    if to_regclass('public.memberships') is not null then
      execute 'delete from public.memberships where person_id = any($1)' using v_p;
    end if;

    -- everything the school owns, children first ($1 school, $2 people, $3 emails)
    for r in select * from (values
      ('batch_items',        'batch_id in (select id from public.batches where school_id = $1)'),
      ('paper_scans',        'school_id = $1'),
      ('batches',            'school_id = $1'),
      ('canvas_pushes',      'school_id = $1'),
      ('canvas_push_batches','school_id = $1'),
      ('canvas_assignments', 'school_id = $1'),
      ('checkout_proposals', 'school_id = $1'),
      ('officer_actions',    'school_id = $1'),
      ('outbound_messages',  'school_id = $1'),
      ('staff_alerts',       'school_id = $1'),
      ('hours_entries',      'school_id = $1'),
      ('hours_requests',     'school_id = $1'),
      ('sessions',           'shift_id in (select id from public.shifts where school_id = $1)'),
      ('signups',            'shift_id in (select id from public.shifts where school_id = $1)'),
      ('scan_tickets',       'school_id = $1'),
      ('kiosk_devices',      'school_id = $1'),
      ('kiosk_pairings',     'school_id = $1'),
      ('shifts',             'school_id = $1'),
      ('events',             'school_id = $1'),
      ('groups',             'school_id = $1'),
      ('schedule_batches',   'school_id = $1'),
      ('shift_templates',    'school_id = $1'),
      ('access_grants',      'school_id = $1'),
      ('access_log',         'school_id = $1'),
      ('scan_attempts',      'person_id = any($2)'),
      ('sign_in_attempts',   'email = any($3)')
    ) t (tbl, cond) loop
      execute format('delete from public.%I where %s', r.tbl, r.cond) using p_id, v_p, v_emails;
      get diagnostics v_n = row_count;
      v_c := v_c || jsonb_build_object(r.tbl, v_n);
    end loop;

    update public.people set import_run_id = null where school_id = p_id and import_run_id is not null;
    delete from public.import_runs where school_id = p_id;
    get diagnostics v_n = row_count;
    v_c := v_c || jsonb_build_object('import_runs', v_n);

    begin
      delete from public.people where school_id = p_id;
      get diagnostics v_n = row_count;
    exception when foreign_key_violation then
      get stacked diagnostics v_det = pg_exception_detail;
      raise exception 'school_still_referenced' using detail = v_det;
    end;
    v_c := v_c || jsonb_build_object('people', v_n);

    if to_regclass('public.memberships') is not null then
      execute 'delete from auth.users u where u.id = any($1) and not exists (select 1 from public.people where auth_user_id = u.id)
                 and not exists (select 1 from public.memberships where auth_user_id = u.id)' using v_auth;
    else
      delete from auth.users u where u.id = any(v_auth)
         and not exists (select 1 from public.people where auth_user_id = u.id);
    end if;
    get diagnostics v_n = row_count;
    v_c := v_c || jsonb_build_object('auth_users', v_n);

    begin
      delete from public.schools where id = p_id;
    exception when foreign_key_violation then
      get stacked diagnostics v_det = pg_exception_detail;
      raise exception 'school_still_referenced' using detail = v_det;
    end;
    v_c := v_c || jsonb_build_object('schools', 1);

    if p_dry_run then raise exception 'dry_run' using detail = v_c::text; end if;
  exception when others then
    get stacked diagnostics v_det = pg_exception_detail;
    if sqlerrm = 'dry_run' then
      v_c := v_det::jsonb;
    else
      raise;
    end if;
  end;

  perform set_config('gatsby.offboarding', '', true);
  perform set_config('gatsby.ledger_delete', '', true);
  return jsonb_build_object('dry_run', p_dry_run, 'counts', v_c);
end $$;

-- ============================================================================ 7. retention

-- Daily. Messages that are still waiting to go (queued, sending, held) are never touched, however old.
-- A phone number is not retention data: person_sms is deliberately not in this function.
create or replace function public.sweep_retention() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_c jsonb := '{}'; v_n bigint;
begin
  delete from public.outbound_messages
   where created_at < now() - interval '180 days' and status in ('sent', 'failed', 'canceled');
  get diagnostics v_n = row_count; v_c := v_c || jsonb_build_object('outbound_messages', v_n);

  delete from public.door_scans where created_at < now() - interval '90 days';
  get diagnostics v_n = row_count; v_c := v_c || jsonb_build_object('door_scans', v_n);

  delete from public.checkout_proposals where created_at < now() - interval '90 days';
  get diagnostics v_n = row_count; v_c := v_c || jsonb_build_object('checkout_proposals', v_n);

  delete from public.staff_alerts where created_at < now() - interval '180 days';
  get diagnostics v_n = row_count; v_c := v_c || jsonb_build_object('staff_alerts', v_n);

  delete from public.settings_changes where changed_at < now() - interval '1 year';
  get diagnostics v_n = row_count; v_c := v_c || jsonb_build_object('settings_changes', v_n);

  delete from public.paper_scans where scanned_at < now() - interval '1 year';
  get diagnostics v_n = row_count; v_c := v_c || jsonb_build_object('paper_scans', v_n);

  update public.kiosk_devices set last_ip = null
   where last_ip is not null and coalesce(last_seen_at, paired_at) < now() - interval '30 days';
  get diagnostics v_n = row_count; v_c := v_c || jsonb_build_object('kiosk_device_ips', v_n);

  update public.push_subscriptions set user_agent = null
   where user_agent is not null and created_at < now() - interval '30 days';
  get diagnostics v_n = row_count; v_c := v_c || jsonb_build_object('push_user_agents', v_n);

  return v_c;
end $$;

-- sweep_kiosk (20261227100000) keeps running hourly for tickets, attempts and pairings; this is the daily job for
-- everything with a longer window.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('sweep-retention') where exists (select 1 from cron.job where jobname = 'sweep-retention');
    perform cron.schedule('sweep-retention', '37 10 * * *', 'select public.sweep_retention()');
  end if;
end $$;

-- ============================================================================ 8. import plan PII

-- A plan carries a phone and a Canvas id for every person only while it is needed. The phone goes as soon as the run
-- is applied (the number then lives in person_sms, and only if the person opts in). The Canvas id has to survive
-- 'applied', because applied -> undo -> re-apply reads it to rebuild canvas_links; at 'locked' a re-apply is
-- impossible, so it goes then. Keys, emails and names stay.
create or replace function public.import_runs_strip_pii() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status in ('applied', 'locked') and jsonb_typeof(new.plan -> 'people') = 'array' then
    new.plan := jsonb_set(new.plan, '{people}', coalesce((
      select jsonb_agg(case when new.status = 'locked' then (e - 'phone') - 'canvas_user_id' else e - 'phone' end)
        from jsonb_array_elements(new.plan -> 'people') e), '[]'));
  end if;
  return new;
end $$;
drop trigger if exists import_runs_strip_pii on public.import_runs;
create trigger import_runs_strip_pii before insert or update of plan, status on public.import_runs
  for each row execute function public.import_runs_strip_pii();

-- One-time backfill: touching the column fires the trigger over every applied or locked run.
update public.import_runs set plan = plan where status in ('applied', 'locked') and plan is not null;

-- ============================================================================ 9. phone numbers are opt-in only

-- Suppression for STOP. Only a salted hash is kept, so the fact that this number said STOP survives without the
-- number itself. START deletes the hash; the person then enters their number again in the app.
create table if not exists public.sms_stops (
  phone_hash text primary key,
  stopped_at timestamptz not null default now()
);
alter table public.sms_stops enable row level security;
revoke all on public.sms_stops from anon, authenticated;

-- Turning texts off in the app deletes the number and any code in flight; queued messages are canceled.
create or replace function public.sms_opt_out() returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.people;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role not in ('student', 'staff') then raise exception 'not_a_student'; end if;
  update public.outbound_messages set status = 'canceled', error = 'opted_out'
   where person_id = v_p.id and status = 'queued';
  delete from public.sms_codes where person_id = v_p.id;
  delete from public.person_sms where person_id = v_p.id;
end $$;

-- STOP deletes the number of the person being answered and keeps only the salted hash. Who is answered keeps the rule
-- of 20270104110000_tenancy_keys: when several people hold the number (a parent, a sibling, a shared line), STOP
-- reaches only the person with the newest text or code to it in the last 30 days, and with none in that window it
-- reaches every holder (the safe side). START only clears the hash: nobody is opted back in, because the person
-- enters their number again, which records a fresh consent.
create or replace function public.sms_inbound(p_phone text, p_body text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_w text := upper(btrim(coalesce(p_body, '')));
  v_hash text := encode(extensions.digest('gatsby-sms-stop:' || coalesce(p_phone, ''), 'sha256'), 'hex');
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
    update public.outbound_messages set status = 'canceled', error = 'opted_out'
     where status = 'queued' and person_id = any (v_holders);
    delete from public.sms_codes where person_id = any (v_who);
    delete from public.person_sms where person_id = any (v_who);
    if coalesce(p_phone, '') <> '' then
      insert into public.sms_stops (phone_hash) values (v_hash) on conflict do nothing;
    end if;
    return 'stop';
  elsif v_w in ('START', 'YES', 'UNSTOP') then
    delete from public.sms_stops where phone_hash = v_hash;
    return 'start';
  elsif v_w = 'HELP' then
    return 'help';
  end if;
  return 'other';
end $$;

-- Same body as before, plus the refusal for a number that replied STOP.
create or replace function public.set_sms_opt_in(p_phone text, p_source text default 'hours_tab',
  p_consent_version text default 'v1') returns public.person_sms
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_row public.person_sms;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s().-]', '', 'g');
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role not in ('student', 'staff') or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  if v_phone ~ '^[0-9]{10}$' then v_phone := '+1' || v_phone; end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'bad_phone'; end if;
  if exists (select 1 from public.sms_stops
              where phone_hash = encode(extensions.digest('gatsby-sms-stop:' || v_phone, 'sha256'), 'hex')) then
    raise exception 'number_stopped';
  end if;
  insert into public.person_sms as s (person_id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version)
  values (v_p.id, v_phone, now(), p_source, p_consent_version)
  on conflict (person_id) do update
    set phone_confirmed_at = case when s.phone is distinct from excluded.phone then null else s.phone_confirmed_at end,
        phone = excluded.phone, sms_opt_in_at = now(), sms_opt_in_source = excluded.sms_opt_in_source,
        sms_consent_version = excluded.sms_consent_version, sms_opt_out_at = null, sms_opt_out_source = null
  returning * into v_row;
  delete from public.sms_codes where person_id = v_p.id;
  return v_row;
end $$;

-- Numbers kept before this rule: opted-out rows go, and so does any student number without an opt-in. A staff number
-- loaded by a school roster stays until the staff member removes it (sms_opt_out), and is never texted without an opt-in.
delete from public.sms_codes where person_id in (
  select s.person_id from public.person_sms s join public.people p on p.id = s.person_id
   where s.sms_opt_out_at is not null or (s.sms_opt_in_at is null and p.role = 'student'));
delete from public.person_sms s using public.people p
 where p.id = s.person_id and (s.sms_opt_out_at is not null or (s.sms_opt_in_at is null and p.role = 'student'));

-- A number that said STOP is never queued again, whichever person still holds it (a number shared by several people
-- loses only the last-texted holder's row on STOP).
create or replace function public._sms_stop_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.person_sms s join public.sms_stops x
               on x.phone_hash = encode(extensions.digest('gatsby-sms-stop:' || s.phone, 'sha256'), 'hex')
              where s.person_id = new.person_id) then
    new.status := 'canceled';
    new.error := 'opted_out';
  end if;
  return new;
end $$;
drop trigger if exists outbound_messages_stop_guard on public.outbound_messages;
create trigger outbound_messages_stop_guard before insert on public.outbound_messages
  for each row execute function public._sms_stop_guard();

-- ============================================================================ 10. grants

revoke all on function
  public.delete_person(uuid, boolean), public.offboard_school(uuid, boolean), public.sweep_retention(),
  public._offboard_guard(), public.import_runs_strip_pii(), public._sms_stop_guard()
  from public, anon, authenticated;
grant execute on function
  public.delete_person(uuid, boolean), public.offboard_school(uuid, boolean), public.sweep_retention()
  to service_role;
