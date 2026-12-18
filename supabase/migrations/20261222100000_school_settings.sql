-- School settings (ADR 0025). Real columns stay where they are; every new feature flag and
-- default lives in one jsonb column, so adding a toggle later never needs a migration. A
-- missing key means the registry default, so a fresh school and an old school behave alike.
-- Writes go through update_school_setting only, which checks an allowlist, logs the change
-- and returns the old value so the client can undo with one more call.

alter table public.schools
  add column if not exists settings jsonb not null default '{}';
do $$ begin
  alter table public.schools add constraint schools_settings_object check (jsonb_typeof(settings) = 'object');
exception when duplicate_object then null; end $$;

create table if not exists public.settings_changes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  key text not null,
  old jsonb,
  new jsonb,
  changed_by uuid references public.people (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index if not exists settings_changes_school on public.settings_changes (school_id, changed_at desc);
create index if not exists settings_changes_key on public.settings_changes (school_id, key, changed_at desc);

alter table public.settings_changes enable row level security;
revoke all on public.settings_changes from anon, authenticated;
grant select on public.settings_changes to authenticated;
grant all on public.settings_changes to service_role;
drop policy if exists settings_changes_read on public.settings_changes;
create policy settings_changes_read on public.settings_changes for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());

-- The allowlist. One row per writable setting: key, where it lives, its type, bounds and default.
-- scripts/check-settings.mjs compares this block with src/features/settings/registry.ts, so a
-- setting that exists on only one side fails CI. Keep one row per line.
create or replace function public._setting_spec(p_key text)
returns table (key text, storage text, col text, kind text, lo numeric, hi numeric, opts text[], dflt jsonb)
language sql immutable set search_path = '' as $$
  select t.key, t.storage, t.col, t.kind, t.lo, t.hi, t.opts, t.dflt from (values
    -- allowlist:begin
    ('feature.kiosk', 'json', null, 'bool', null::numeric, null::numeric, null::text[], 'true'::jsonb),
    ('feature.leaderboard', 'json', null, 'select', null, null, array['roster', 'grade', 'off'], '"roster"'::jsonb),
    ('feature.ranks_to_students', 'json', null, 'bool', null, null, null, 'true'::jsonb),
    ('feature.behind_pace', 'json', null, 'bool', null, null, null, 'true'::jsonb),
    ('feature.hour_requests', 'json', null, 'bool', null, null, null, 'true'::jsonb),
    ('feature.waitlist', 'json', null, 'bool', null, null, null, 'true'::jsonb),
    ('feature.recurring', 'json', null, 'bool', null, null, null, 'true'::jsonb),
    ('feature.texts', 'json', null, 'bool', null, null, null, 'true'::jsonb),
    ('feature.canvas_sync', 'json', null, 'bool', null, null, null, 'false'::jsonb),
    ('feature.staff', 'json', null, 'bool', null, null, null, 'true'::jsonb),
    ('feature.officers', 'json', null, 'bool', null, null, null, 'true'::jsonb),
    ('school.hours_goal', 'column', 'hours_goal', 'num', 1, 200, null, '25'::jsonb),
    ('school.checkin_opens_minutes', 'column', 'checkin_opens_minutes', 'int', 0, 120, null, '15'::jsonb),
    ('school.reminder_hour', 'column', 'reminder_hour', 'int', 8, 20, null, '18'::jsonb),
    ('school.promotion_cutoff_minutes', 'column', 'promotion_cutoff_minutes', 'int', 0, 1440, null, '120'::jsonb),
    ('shift.close_minutes_before', 'json', null, 'int', 0, 240, null, '0'::jsonb),
    ('event.credit_rule', 'json', null, 'select', null, null, array['fixed', 'actual'], '"fixed"'::jsonb),
    ('event.fixed_hours', 'json', null, 'num', 0.25, 24, null, '2'::jsonb),
    ('review.auto_present_clean', 'json', null, 'bool', null, null, null, 'false'::jsonb),
    ('texts.short_notice_minutes', 'json', null, 'int', 5, 240, null, '30'::jsonb),
    ('canvas.points_possible', 'json', null, 'num', 1, 1000, null, '20'::jsonb)
    -- allowlist:end
  ) as t(key, storage, col, kind, lo, hi, opts, dflt)
  where t.key = p_key
$$;

-- A school's value for one key, defaults included. For server code that runs without a
-- signed-in person (the text sender, the Canvas worker): check feature.texts or
-- feature.canvas_sync here before sending or pushing.
create or replace function public.school_setting(p_school uuid, p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_spec record; v_s public.schools; v_val jsonb;
begin
  select * into v_spec from public._setting_spec(p_key);
  if not found then raise exception 'unknown_setting'; end if;
  select * into v_s from public.schools where id = p_school;
  if not found then return null; end if;
  if v_spec.storage = 'column' then
    execute format('select to_jsonb(s.%I) from public.schools s where s.id = $1', v_spec.col) into v_val using p_school;
    return v_val;
  end if;
  return coalesce(v_s.settings -> p_key, v_spec.dflt);
end $$;

create or replace function public.update_school_setting(p_key text, p_value jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people;
  v_spec record;
  v_old jsonb;
  v_n numeric;
begin
  -- Admins only today. ADR 0021 adds scoped grants: swap this line for the scope check.
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into v_p from public.people where auth_user_id = auth.uid();

  select * into v_spec from public._setting_spec(p_key);
  if not found then raise exception 'unknown_setting'; end if;

  if p_value is null then raise exception 'bad_value'; end if;
  case v_spec.kind
    when 'bool' then
      if jsonb_typeof(p_value) <> 'boolean' then raise exception 'bad_value'; end if;
    when 'int', 'num' then
      if jsonb_typeof(p_value) <> 'number' then raise exception 'bad_value'; end if;
      v_n := (p_value #>> '{}')::numeric;
      if v_n < v_spec.lo or v_n > v_spec.hi then raise exception 'out_of_range'; end if;
      if v_spec.kind = 'int' and v_n <> trunc(v_n) then raise exception 'bad_value'; end if;
    when 'select' then
      if jsonb_typeof(p_value) <> 'string' or not ((p_value #>> '{}') = any (v_spec.opts)) then
        raise exception 'bad_value';
      end if;
  end case;

  v_old := public.school_setting(v_p.school_id, p_key);
  if v_old is not distinct from p_value then return v_old; end if;

  if v_spec.storage = 'column' then
    case v_spec.col
      when 'hours_goal' then
        update public.schools set hours_goal = (p_value #>> '{}')::numeric where id = v_p.school_id;
      when 'checkin_opens_minutes' then
        update public.schools set checkin_opens_minutes = (p_value #>> '{}')::numeric::smallint where id = v_p.school_id;
      when 'reminder_hour' then
        update public.schools set reminder_hour = (p_value #>> '{}')::numeric::smallint where id = v_p.school_id;
      when 'promotion_cutoff_minutes' then
        update public.schools set promotion_cutoff_minutes = (p_value #>> '{}')::numeric::integer where id = v_p.school_id;
    end case;
  else
    update public.schools set settings = jsonb_set(settings, array[p_key], p_value, true) where id = v_p.school_id;
  end if;

  insert into public.settings_changes (school_id, key, old, new, changed_by)
  values (v_p.school_id, p_key, v_old, p_value, v_p.id);

  -- Texts off cancels what is queued; texts on brings back only what this switch canceled
  -- and skips any message that a newer one has since replaced.
  if p_key = 'feature.texts' then
    if p_value = 'false'::jsonb then
      update public.outbound_messages set status = 'canceled', error = 'texts_off'
       where school_id = v_p.school_id and status = 'queued';
    else
      update public.outbound_messages m set status = 'queued', error = null
       where m.id in (
         select distinct on (c.signup_id, c.kind, case when c.signup_id is null then c.id end) c.id
           from public.outbound_messages c
          where c.school_id = v_p.school_id and c.status = 'canceled' and c.error = 'texts_off'
            and (c.expires_at is null or c.expires_at > now())
          order by c.signup_id, c.kind, case when c.signup_id is null then c.id end, c.created_at desc, c.id desc)
         and not exists (
           select 1 from public.outbound_messages o
            where o.id <> m.id and o.signup_id = m.signup_id and o.kind = m.kind and o.status <> 'canceled');
    end if;
  end if;

  return v_old;
end $$;

-- What a student may know about the school's switches. Students never select schools.settings.
create or replace function public.my_school_flags() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'feature.leaderboard', coalesce(s.settings -> 'feature.leaderboard', '"roster"'::jsonb),
    'feature.ranks_to_students', coalesce(s.settings -> 'feature.ranks_to_students', 'true'::jsonb),
    'feature.hour_requests', coalesce(s.settings -> 'feature.hour_requests', 'true'::jsonb),
    'feature.waitlist', coalesce(s.settings -> 'feature.waitlist', 'true'::jsonb))
  from public.schools s where s.id = public.current_school_id()
$$;

revoke all on function public._setting_spec(text) from public, anon, authenticated;
revoke all on function public.school_setting(uuid, text) from public, anon, authenticated;
grant execute on function public.school_setting(uuid, text) to service_role;
revoke all on function public.update_school_setting(text, jsonb) from public, anon;
grant execute on function public.update_school_setting(text, jsonb) to authenticated;
revoke all on function public.my_school_flags() from public, anon;
grant execute on function public.my_school_flags() to authenticated;

-- Texts and Canvas sync honor their switches at the claim, so anything queued while a switch
-- is off waits instead of leaving. Bodies match the originals apart from the flag test.
create or replace function public.claim_messages(p_limit integer default 50, p_now timestamptz default now())
returns table (id uuid, phone text, body text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  update public.outbound_messages m set status = 'canceled', error = 'expired'
   where m.status = 'queued' and m.expires_at is not null and m.expires_at <= p_now;
  update public.outbound_messages m set status = 'canceled', error = 'ineligible'
    from public.people p
   where p.id = m.person_id and m.status = 'queued'
     and (p.status <> 'active'
          or not exists (select 1 from public.person_sms s
                          where s.person_id = p.id and s.sms_opt_in_at is not null and s.sms_opt_out_at is null));

  return query
  with c as (
    select m.id from public.outbound_messages m
      join public.person_sms s on s.person_id = m.person_id
      join public.schools sc on sc.id = m.school_id
     where m.status = 'queued' and m.send_after <= p_now and s.phone_confirmed_at is not null
       and public.school_setting(m.school_id, 'feature.texts') = 'true'::jsonb
       and extract(hour from p_now at time zone sc.timezone) between 8 and 20
     order by m.send_after
     limit p_limit
       for update of m skip locked)
  update public.outbound_messages m set status = 'sending', attempts = m.attempts + 1
    from c
   where m.id = c.id
  returning m.id, (select s.phone from public.person_sms s where s.person_id = m.person_id), m.body;
end $$;

create or replace function public.claim_canvas_pushes(p_limit integer default 50)
returns table (push_id uuid, canvas_course_id bigint, canvas_assignment_id bigint, canvas_user_id bigint, score numeric)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query
  with c as (
    select pu.id from public.canvas_pushes pu
      join public.canvas_assignments ca on ca.id = pu.assignment_id
      join public.canvas_links cl on cl.person_id = pu.person_id and cl.school_id = ca.school_id
     where ca.status = 'created' and ca.canvas_assignment_id is not null
       and public.school_setting(ca.school_id, 'feature.canvas_sync') = 'true'::jsonb
       and (pu.status = 'queued' or (pu.status = 'sending' and pu.updated_at < now() - interval '15 minutes'))
     order by pu.queued_at
     limit p_limit
       for update of pu skip locked)
  update public.canvas_pushes pu set status = 'sending', attempts = pu.attempts + 1, updated_at = now()
    from c, public.canvas_assignments ca, public.canvas_links cl
   where pu.id = c.id and ca.id = pu.assignment_id and cl.person_id = pu.person_id
  returning pu.id, ca.canvas_course_id, ca.canvas_assignment_id, cl.canvas_user_id, pu.score;
end $$;

-- create or replace keeps the existing grants; restated so a fresh database matches.
revoke all on function public.claim_messages(integer, timestamptz), public.claim_canvas_pushes(integer)
  from public, anon, authenticated;
grant execute on function public.claim_messages(integer, timestamptz), public.claim_canvas_pushes(integer)
  to service_role;
