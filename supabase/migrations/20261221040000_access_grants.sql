-- Staff, admins and scoped grants (ADR 0021), part one: the schema and a fail-closed rollout.
-- `teacher` becomes `staff`. Admin is a flag on a staff row. Everything that used to say is_teacher()
-- now means is_admin(), so on the day this ships only the admins keep today's powers and nothing widens.
-- Scoped checks (can, my_events) are defined here and put to work by the enforcement migration.

-- ============================================================================ roles

do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.people'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%teacher%'
  loop
    execute format('alter table public.people drop constraint %I', c);
  end loop;
end $$;
update public.people set role = 'staff' where role = 'teacher';
alter table public.people drop constraint if exists people_role_check;
alter table public.people add constraint people_role_check check (role in ('student', 'staff'));

alter table public.people add column if not exists is_admin boolean not null default false;
alter table public.people drop constraint if exists people_admin_is_staff;
alter table public.people add constraint people_admin_is_staff check (not is_admin or role = 'staff');

-- ============================================================================ groups and event scope

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, school_id),
  unique (school_id, name)
);

alter table public.events add column if not exists audience text not null default 'students';
alter table public.events drop constraint if exists events_audience_check;
alter table public.events add constraint events_audience_check check (audience in ('students', 'staff'));
alter table public.events add column if not exists group_id uuid;
alter table public.events drop constraint if exists events_group_fk;
alter table public.events add constraint events_group_fk
  foreign key (group_id, school_id) references public.groups (id, school_id);
create index if not exists events_group on public.events (group_id) where group_id is not null;

-- ============================================================================ grants and the log

create table if not exists public.access_grants (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  capability text not null check (capability in ('plan', 'review', 'door', 'message', 'people', 'grades')),
  scope_kind text not null check (scope_kind in ('all', 'audience', 'group', 'event')),
  scope_audience text check (scope_audience in ('students', 'staff')),
  scope_id uuid,
  preset text,
  granted_by uuid not null references public.people (id),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references public.people (id),
  revoked_reason text check (revoked_reason in ('revoked', 'account_disabled', 'group_archived', 'event_archived')),
  restored_from uuid references public.access_grants (id),
  check ((scope_kind = 'audience') = (scope_audience is not null)),
  check ((scope_kind in ('group', 'event')) = (scope_id is not null)),
  check (capability <> 'grades' or scope_kind = 'all'),
  check ((revoked_at is null) = (revoked_reason is null))
);
create unique index if not exists access_grants_one_live on public.access_grants
  (person_id, capability, scope_kind, coalesce(scope_audience, ''), coalesce(scope_id, '00000000-0000-0000-0000-000000000000'))
  where revoked_at is null;
create index if not exists access_grants_person on public.access_grants (person_id) where revoked_at is null;
create index if not exists access_grants_school on public.access_grants (school_id, granted_at desc);

create table if not exists public.access_log (
  id bigint generated always as identity primary key,
  school_id uuid not null,
  actor_id uuid,
  target_id uuid not null,
  action text not null check (action in ('grant', 'revoke', 'expire', 'admin_on', 'admin_off', 'auto_revoke', 'renew')),
  grant_id uuid,
  detail jsonb not null default '{}',
  at timestamptz not null default now()
);
create index if not exists access_log_school on public.access_log (school_id, at desc);

create or replace function public.access_log_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'access_log_append_only';
end $$;
drop trigger if exists access_log_append_only on public.access_log;
create trigger access_log_append_only before update or delete on public.access_log
  for each row execute function public.access_log_append_only();

-- ============================================================================ helpers

-- A grant is live while it is not revoked and has not reached its time. Nothing sweeps this; expiry is computed.
create or replace function public._grant_live(g public.access_grants) returns boolean
language sql stable set search_path = '' as $$
  select g.revoked_at is null and (g.expires_at is null or g.expires_at > now())
$$;

create or replace function public._grant_covers(g public.access_grants, e public.events) returns boolean
language sql immutable set search_path = '' as $$
  select g.school_id = e.school_id and case g.scope_kind
           when 'all' then true
           when 'audience' then g.scope_audience = e.audience
           when 'group' then g.scope_id = e.group_id
           when 'event' then g.scope_id = e.id
         end
$$;

create or replace function public._access_log(p_school uuid, p_actor uuid, p_target uuid, p_action text,
  p_grant uuid default null, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.access_log (school_id, actor_id, target_id, action, grant_id, detail)
  values (p_school, p_actor, p_target, p_action, p_grant, coalesce(p_detail, '{}'))
$$;

-- The end of the school's current term as a timestamp, or null between terms.
create or replace function public._term_end(p_school uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select ((t.ends_on + 1)::timestamp at time zone sc.timezone)
    from public.terms t join public.schools sc on sc.id = t.school_id
   where t.school_id = p_school
     and (now() at time zone sc.timezone)::date between t.starts_on and t.ends_on
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin and role = 'staff' and status = 'active'
                   from public.people where auth_user_id = auth.uid()), false)
$$;

-- Fail-closed rollout: every old teacher check now asks for an admin.
create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin and role = 'staff' and status = 'active'
                   from public.people where auth_user_id = auth.uid()), false)
$$;

-- May the caller use this capability on this event? Admins always. With no event it asks whether the caller
-- holds the capability anywhere, which only list screens use. A door grant that expired or was revoked still
-- works until the end of any shift of that event that began before it stopped, so a line is never stranded.
create or replace function public.can(p_cap text, p_event uuid default null) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_me public.people; e public.events;
begin
  select * into v_me from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then return false; end if;
  if p_cap not in ('plan', 'review', 'door', 'message', 'people', 'grades') then return false; end if;
  if v_me.is_admin and v_me.role = 'staff' then return true; end if;
  if v_me.role = 'student' and p_cap <> 'door' then return false; end if;

  if p_event is null then
    return exists (select 1 from public.access_grants g
                    where g.person_id = v_me.id and g.capability = p_cap and public._grant_live(g));
  end if;

  select * into e from public.events where id = p_event and school_id = v_me.school_id;
  if not found then return false; end if;
  return exists (
    select 1 from public.access_grants g
     where g.person_id = v_me.id and g.capability = p_cap and public._grant_covers(g, e)
       and (public._grant_live(g)
            or (p_cap = 'door' and exists (
                  select 1 from public.shifts s
                   where s.event_id = e.id and s.starts_at <= now() and s.ends_at > now()
                     and s.starts_at < least(coalesce(g.revoked_at, 'infinity'), coalesce(g.expires_at, 'infinity'))))));
end $$;

-- May the caller manage this person? Admins, or a live people grant that covers the person's audience.
create or replace function public.can_person(p_cap text, p_person uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_me public.people; v_t public.people;
begin
  select * into v_me from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then return false; end if;
  select * into v_t from public.people where id = p_person and school_id = v_me.school_id;
  if not found then return false; end if;
  if v_me.is_admin and v_me.role = 'staff' then return true; end if;
  if p_cap <> 'people' or v_me.role <> 'staff' then return false; end if;
  return exists (select 1 from public.access_grants g
                  where g.person_id = v_me.id and g.capability = 'people' and public._grant_live(g)
                    and (g.scope_kind = 'all'
                         or (g.scope_kind = 'audience'
                             and g.scope_audience = case v_t.role when 'student' then 'students' else 'staff' end)));
end $$;

-- The event ids a capability covers for the caller, so a policy reads the grant table once per query.
create or replace function public.my_events(p_cap text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select e.id
    from public.events e
    join public.people me on me.auth_user_id = auth.uid() and me.status = 'active' and me.school_id = e.school_id
   where (me.is_admin and me.role = 'staff')
      or exists (select 1 from public.access_grants g
                  where g.person_id = me.id and g.capability = p_cap and public._grant_live(g)
                    and public._grant_covers(g, e))
$$;

-- May the caller open the console at all? Admins, or staff holding any live grant.
create or replace function public.is_console() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role = 'staff' and p.status = 'active'
                          and (p.is_admin or exists (select 1 from public.access_grants g
                                                      where g.person_id = p.id and public._grant_live(g)))
                     from public.people p where p.auth_user_id = auth.uid()), false)
$$;

-- ============================================================================ guards

-- Defence behind the RPCs: a student never holds more than the door, and a grant stays inside its school.
create or replace function public.access_grants_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  select role into v_role from public.people where id = new.person_id and school_id = new.school_id;
  if not found then raise exception 'person_not_found'; end if;
  if v_role = 'student' and new.capability <> 'door' then raise exception 'students_door_only'; end if;
  if new.scope_kind = 'group' and not exists (
       select 1 from public.groups where id = new.scope_id and school_id = new.school_id) then
    raise exception 'scope_not_found';
  end if;
  if new.scope_kind = 'event' and not exists (
       select 1 from public.events where id = new.scope_id and school_id = new.school_id) then
    raise exception 'scope_not_found';
  end if;
  if new.capability = 'people' and new.scope_kind in ('group', 'event') then raise exception 'bad_scope'; end if;
  return new;
end $$;
drop trigger if exists access_grants_guard on public.access_grants;
create trigger access_grants_guard before insert on public.access_grants
  for each row execute function public.access_grants_guard();

-- An admin who stops being an active admin leaves another one behind, always. Disabling an admin clears the
-- flag, and disabling the last one is refused.
create or replace function public.people_admin_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.is_admin and old.status = 'active' then
    if new.status = 'disabled' then new.is_admin := false; end if;
    if not new.is_admin or new.status <> 'active' then
      perform 1 from public.people where school_id = old.school_id and is_admin and status = 'active' for update;
      if not exists (select 1 from public.people
                      where school_id = old.school_id and id <> old.id and is_admin and status = 'active') then
        raise exception 'last_admin';
      end if;
      if not new.is_admin then
        perform public._access_log(old.school_id, public.current_person_id(), old.id, 'admin_off', null,
          case when new.status = 'disabled' then '{"reason":"account_disabled"}'::jsonb else '{}'::jsonb end);
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists people_admin_guard on public.people;
create trigger people_admin_guard before update of is_admin, status on public.people
  for each row execute function public.people_admin_guard();

create or replace function public.people_disabled_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.access_grants;
begin
  for r in update public.access_grants
              set revoked_at = now(), revoked_reason = 'account_disabled'
            where person_id = new.id and revoked_at is null returning * loop
    perform public._access_log(r.school_id, public.current_person_id(), r.person_id, 'auto_revoke', r.id,
      jsonb_build_object('reason', 'account_disabled', 'capability', r.capability, 'scope_kind', r.scope_kind));
  end loop;
  return null;
end $$;
drop trigger if exists people_disabled_access on public.people;
create trigger people_disabled_access after update of status on public.people
  for each row when (new.status = 'disabled' and old.status is distinct from 'disabled')
  execute function public.people_disabled_access();

-- A dissolved group or an archived event takes its scoped grants with it; the rows stay as history.
create or replace function public.scope_archived_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.access_grants; v_kind text := tg_argv[0];
begin
  for r in update public.access_grants
              set revoked_at = now(), revoked_reason = v_kind || '_archived'
            where scope_kind = v_kind and scope_id = new.id and revoked_at is null returning * loop
    perform public._access_log(r.school_id, public.current_person_id(), r.person_id, 'auto_revoke', r.id,
      jsonb_build_object('reason', v_kind || '_archived', 'capability', r.capability));
  end loop;
  return null;
end $$;
drop trigger if exists groups_archived_access on public.groups;
create trigger groups_archived_access after update of archived_at on public.groups
  for each row when (new.archived_at is not null and old.archived_at is null)
  execute function public.scope_archived_access('group');
drop trigger if exists events_archived_access on public.events;
create trigger events_archived_access after update of archived_at on public.events
  for each row when (new.archived_at is not null and old.archived_at is null)
  execute function public.scope_archived_access('event');

-- ============================================================================ RLS and grants

alter table public.groups enable row level security;
alter table public.access_grants enable row level security;
alter table public.access_log enable row level security;

grant select on public.groups, public.access_grants, public.access_log to authenticated;
grant insert (school_id, name), update (name, archived_at) on public.groups to authenticated;
grant insert (audience, group_id), update (audience, group_id) on public.events to authenticated;

drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select to authenticated
  using (school_id = public.current_school_id());
drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups for insert to authenticated
  with check (public.is_admin() and school_id = public.current_school_id());
drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups for update to authenticated
  using (public.is_admin() and school_id = public.current_school_id())
  with check (school_id = public.current_school_id());

drop policy if exists access_grants_read on public.access_grants;
create policy access_grants_read on public.access_grants for select to authenticated
  using (person_id = public.current_person_id()
         or (public.is_admin() and school_id = public.current_school_id()));
drop policy if exists access_log_read on public.access_log;
create policy access_log_read on public.access_log for select to authenticated
  using (public.is_admin() and school_id = public.current_school_id());

-- ============================================================================ granting

create or replace function public.grant_access(
  p_person uuid, p_caps text[], p_scope_kind text,
  p_scope_audience text default null, p_scope_id uuid default null,
  p_expires_at timestamptz default null, p_preset text default null)
returns setof public.access_grants
language plpgsql security definer set search_path = '' as $$
declare
  v_me public.people; v_t public.people; v_cap text; v_caps text[];
  v_old public.access_grants; v_new public.access_grants;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select * into v_me from public.people where auth_user_id = auth.uid();
  select * into v_t from public.people where id = p_person and school_id = v_me.school_id;
  if not found then raise exception 'person_not_found'; end if;
  if v_t.id = v_me.id then raise exception 'cannot_grant_self'; end if;
  if v_t.status = 'disabled' then raise exception 'account_disabled'; end if;

  select coalesce(array_agg(distinct c order by c), '{}') into v_caps from unnest(p_caps) c;
  if cardinality(v_caps) = 0 then raise exception 'no_capabilities'; end if;
  if exists (select 1 from unnest(v_caps) c where c not in ('plan', 'review', 'door', 'message', 'people', 'grades')) then
    raise exception 'bad_capability';
  end if;

  if p_scope_kind not in ('all', 'audience', 'group', 'event') then raise exception 'bad_scope'; end if;
  if (p_scope_kind = 'audience') is distinct from (p_scope_audience is not null)
     or (p_scope_kind in ('group', 'event')) is distinct from (p_scope_id is not null)
     or (p_scope_audience is not null and p_scope_audience not in ('students', 'staff')) then
    raise exception 'bad_scope';
  end if;
  if v_t.role = 'student' and exists (select 1 from unnest(v_caps) c where c <> 'door') then
    raise exception 'students_door_only';
  end if;
  if 'grades' = any (v_caps) and p_scope_kind <> 'all' then raise exception 'grades_school_only'; end if;
  if 'people' = any (v_caps) and p_scope_kind in ('group', 'event') then raise exception 'bad_scope'; end if;
  if p_scope_kind = 'group' and not exists (
       select 1 from public.groups where id = p_scope_id and school_id = v_me.school_id and archived_at is null) then
    raise exception 'scope_not_found';
  end if;
  if p_scope_kind = 'event' and not exists (
       select 1 from public.events where id = p_scope_id and school_id = v_me.school_id and archived_at is null) then
    raise exception 'scope_not_found';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then raise exception 'expiry_in_past'; end if;

  perform pg_advisory_xact_lock(hashtext(p_person::text));
  if v_t.status = 'pending' then update public.people set status = 'active' where id = v_t.id; end if;

  foreach v_cap in array v_caps loop
    select * into v_old from public.access_grants
     where person_id = p_person and capability = v_cap and scope_kind = p_scope_kind
       and coalesce(scope_audience, '') = coalesce(p_scope_audience, '')
       and scope_id is not distinct from p_scope_id and revoked_at is null;
    if found then
      -- Already there: the same terms are a no-op, a different end date is a renewal.
      if v_old.expires_at is not distinct from p_expires_at and public._grant_live(v_old) then continue; end if;
      update public.access_grants set expires_at = p_expires_at, preset = coalesce(p_preset, preset)
       where id = v_old.id returning * into v_new;
      perform public._access_log(v_me.school_id, v_me.id, p_person, 'renew', v_new.id,
        jsonb_build_object('capability', v_cap, 'scope_kind', p_scope_kind, 'expires_at', p_expires_at,
                           'was', v_old.expires_at));
    else
      insert into public.access_grants (school_id, person_id, capability, scope_kind, scope_audience, scope_id,
                                        preset, granted_by, expires_at)
      values (v_me.school_id, p_person, v_cap, p_scope_kind, p_scope_audience, p_scope_id,
              p_preset, v_me.id, p_expires_at)
      returning * into v_new;
      perform public._access_log(v_me.school_id, v_me.id, p_person, 'grant', v_new.id,
        jsonb_build_object('capability', v_cap, 'scope_kind', p_scope_kind, 'scope_audience', p_scope_audience,
                           'scope_id', p_scope_id, 'expires_at', p_expires_at, 'preset', p_preset));
    end if;
    return next v_new;
  end loop;
  perform public._sync_officer(p_person);
  return;
end $$;

-- Returns how many live rows it ended; a row already revoked is left alone.
create or replace function public.revoke_access(p_grant_ids uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; r public.access_grants; v_n integer := 0;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select * into v_me from public.people where auth_user_id = auth.uid();
  for r in update public.access_grants
              set revoked_at = now(), revoked_by = v_me.id, revoked_reason = 'revoked'
            where id = any (p_grant_ids) and school_id = v_me.school_id and revoked_at is null returning * loop
    v_n := v_n + 1;
    perform public._access_log(v_me.school_id, v_me.id, r.person_id, 'revoke', r.id,
      jsonb_build_object('capability', r.capability, 'scope_kind', r.scope_kind, 'scope_audience', r.scope_audience,
                         'scope_id', r.scope_id));
    perform public._sync_officer(r.person_id);
  end loop;
  return v_n;
end $$;

-- Copies revoked rows back as new grants, which is what Undo calls. Rows whose time already ran out, rows
-- that have a live twin and people who are no longer active are skipped. The new row remembers the first one.
create or replace function public.restore_access(p_grant_ids uuid[]) returns setof public.access_grants
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; r public.access_grants; v_new public.access_grants;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select * into v_me from public.people where auth_user_id = auth.uid();
  for r in select g.* from public.access_grants g join public.people p on p.id = g.person_id
            where g.id = any (p_grant_ids) and g.school_id = v_me.school_id and g.revoked_at is not null
              and p.status = 'active' and (g.expires_at is null or g.expires_at > now())
            order by g.granted_at, g.id loop
    if r.person_id = v_me.id then raise exception 'cannot_grant_self'; end if;
    perform pg_advisory_xact_lock(hashtext(r.person_id::text));
    continue when exists (
      select 1 from public.access_grants x
       where x.person_id = r.person_id and x.capability = r.capability and x.scope_kind = r.scope_kind
         and coalesce(x.scope_audience, '') = coalesce(r.scope_audience, '')
         and x.scope_id is not distinct from r.scope_id and x.revoked_at is null);
    continue when r.scope_kind = 'group' and not exists (
      select 1 from public.groups where id = r.scope_id and archived_at is null);
    continue when r.scope_kind = 'event' and not exists (
      select 1 from public.events where id = r.scope_id and archived_at is null);
    insert into public.access_grants (school_id, person_id, capability, scope_kind, scope_audience, scope_id, preset,
                                      granted_by, expires_at, restored_from)
    values (r.school_id, r.person_id, r.capability, r.scope_kind, r.scope_audience, r.scope_id, r.preset,
            v_me.id, r.expires_at, coalesce(r.restored_from, r.id))
    returning * into v_new;
    perform public._access_log(v_me.school_id, v_me.id, r.person_id, 'grant', v_new.id,
      jsonb_build_object('capability', r.capability, 'scope_kind', r.scope_kind, 'restored_from', r.id,
                         'first_granted_by', r.granted_by, 'first_granted_at', r.granted_at));
    perform public._sync_officer(r.person_id);
    return next v_new;
  end loop;
  return;
end $$;

-- Making or removing an admin is the one grant with no ceiling, so the target's full name is typed back.
create or replace function public.set_admin(p_person uuid, p_on boolean, p_confirm_name text) returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; v_t public.people;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select * into v_me from public.people where auth_user_id = auth.uid();
  select * into v_t from public.people where id = p_person and school_id = v_me.school_id;
  if not found then raise exception 'person_not_found'; end if;
  if lower(btrim(coalesce(p_confirm_name, ''))) <> lower(btrim(v_t.full_name)) then raise exception 'name_mismatch'; end if;
  if coalesce(p_on, false) then
    if v_t.role <> 'staff' then raise exception 'admin_must_be_staff'; end if;
    if v_t.status <> 'active' then raise exception 'person_not_active'; end if;
    if not v_t.is_admin then
      update public.people set is_admin = true where id = v_t.id returning * into v_t;
      perform public._access_log(v_me.school_id, v_me.id, v_t.id, 'admin_on');
    end if;
  elsif v_t.is_admin then
    -- people_admin_guard refuses with last_admin when nobody else would be left, and writes the log line.
    update public.people set is_admin = false where id = v_t.id returning * into v_t;
  end if;
  return v_t;
end $$;

-- ============================================================================ officers become door grants

-- The old officer flag stays as a mirror for the roster screens; the grant is the authority.
create or replace function public._sync_officer(p_person uuid) returns void
language sql security definer set search_path = '' as $$
  update public.people p
     set is_officer = exists (select 1 from public.access_grants g
                               where g.person_id = p.id and g.capability = 'door' and public._grant_live(g))
   where p.id = p_person and p.role = 'student'
$$;

create or replace function public.is_officer() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role = 'student' and p.status = 'active'
                          and exists (select 1 from public.access_grants g
                                       where g.person_id = p.id and g.capability = 'door' and public._grant_live(g))
                     from public.people p where p.auth_user_id = auth.uid()), false)
$$;

create or replace function public.set_officer(p_person_id uuid, p_on boolean) returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_row public.people; r public.access_grants; v_id uuid;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.people
     set is_officer = coalesce(p_on, false),
         officer_since = case when p_on then coalesce(officer_since, now()) end,
         officer_by = case when p_on then v_t.id end
   where id = p_person_id and school_id = v_t.school_id and role = 'student' and status = 'active'
  returning * into v_row;
  if not found then raise exception 'person_not_found'; end if;
  if coalesce(p_on, false) then
    insert into public.access_grants (school_id, person_id, capability, scope_kind, scope_audience, granted_by, expires_at, preset)
    values (v_t.school_id, p_person_id, 'door', 'audience', 'students', v_t.id, public._term_end(v_t.school_id), 'door')
    on conflict do nothing returning id into v_id;
    if v_id is not null then
      perform public._access_log(v_t.school_id, v_t.id, p_person_id, 'grant', v_id,
        jsonb_build_object('capability', 'door', 'scope_kind', 'audience', 'scope_audience', 'students', 'via', 'set_officer'));
    end if;
  else
    for r in update public.access_grants
                set revoked_at = now(), revoked_by = v_t.id, revoked_reason = 'revoked'
              where person_id = p_person_id and capability = 'door' and revoked_at is null returning * loop
      perform public._access_log(v_t.school_id, v_t.id, p_person_id, 'revoke', r.id,
        jsonb_build_object('capability', 'door', 'via', 'set_officer'));
    end loop;
  end if;
  select * into v_row from public.people where id = p_person_id;
  return v_row;
end $$;

-- Existing officers get a door grant on students' events until the current term ends.
insert into public.access_grants (school_id, person_id, capability, scope_kind, scope_audience, granted_by,
                                  granted_at, expires_at, preset)
select p.school_id, p.id, 'door', 'audience', 'students',
       coalesce(p.officer_by,
                (select a.id from public.people a where a.school_id = p.school_id and a.is_admin order by a.created_at limit 1),
                p.id),
       coalesce(p.officer_since, now()), public._term_end(p.school_id), 'door'
  from public.people p
 where p.is_officer and p.role = 'student'
on conflict do nothing;

-- The door now asks the grant table, and an admin's own door work is reviewed by nobody else.
create or replace function public._door_actor(p_shift_id uuid) returns public.people
language plpgsql stable security definer set search_path = '' as $$
declare v_p public.people; s public.shifts; sc public.schools;
begin
  select * into v_p from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found or not public.can('door') then raise exception 'not_an_officer'; end if;
  select s2.* into s from public.shifts s2 join public.events e on e.id = s2.event_id
   where s2.id = p_shift_id and s2.school_id = v_p.school_id and e.archived_at is null;
  if not found then raise exception 'shift_not_found'; end if;
  if not public.can('door', s.event_id) then raise exception 'not_an_officer'; end if;
  select * into sc from public.schools where id = s.school_id;
  if (s.starts_at at time zone sc.timezone)::date <> (now() at time zone sc.timezone)::date then
    raise exception 'shift_not_today';
  end if;
  return v_p;
end $$;

create or replace function public._door_log(p_actor public.people, p_action text, p_shift uuid, p_signup uuid,
  p_person uuid, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.officer_actions (school_id, actor_id, action, shift_id, signup_id, person_id, detail,
                                      reviewed_by, reviewed_at)
  values (p_actor.school_id, p_actor.id, p_action, p_shift, p_signup, p_person, p_detail,
          case when p_actor.is_admin then p_actor.id end,
          case when p_actor.is_admin then now() end)
$$;

-- ============================================================================ sign-in

-- An unknown staff-domain login is staff, active, and harmless until someone grants it something.
create or replace function public.claim_person() returns public.people
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(auth.jwt() ->> 'email');
  v_domain text;
  v_school public.schools;
  v_person public.people;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;

  select * into v_person from public.people where auth_user_id = v_uid;
  if found then return v_person; end if;

  select * into v_person from public.people
   where email = v_email order by created_at limit 1;
  if found then
    if v_person.status = 'disabled' then raise exception 'account_disabled'; end if;
    if v_person.auth_user_id is not null then raise exception 'email_already_claimed'; end if;
    update public.people set auth_user_id = v_uid where id = v_person.id returning * into v_person;
    return v_person;
  end if;

  v_domain := split_part(v_email, '@', 2);
  select * into v_school from public.schools
   where v_domain = any (student_domains) or v_domain = any (staff_domains) limit 1;
  if not found then raise exception 'domain_not_allowed'; end if;

  if v_domain = any (v_school.staff_domains) then
    insert into public.people (school_id, auth_user_id, email, full_name, role, status)
    values (v_school.id, v_uid, v_email,
            coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', v_email), 'staff', 'active')
    returning * into v_person;
    return v_person;
  end if;

  insert into public.people (school_id, auth_user_id, email, full_name, role, status)
  values (v_school.id, v_uid, v_email,
          coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', v_email), 'student', 'active')
  returning * into v_person;
  return v_person;
end $$;

-- ============================================================================ nightly expiry log

-- Expiry already works without this; the job only writes the line that makes the log read like a story.
create or replace function public.log_expired_access() returns integer
language plpgsql security definer set search_path = '' as $$
declare r public.access_grants; v_n integer := 0;
begin
  for r in select g.* from public.access_grants g
            where g.revoked_at is null and g.expires_at is not null and g.expires_at <= now()
              and not exists (select 1 from public.access_log l where l.grant_id = g.id and l.action = 'expire') loop
    perform public._access_log(r.school_id, null, r.person_id, 'expire', r.id,
      jsonb_build_object('capability', r.capability, 'scope_kind', r.scope_kind, 'expires_at', r.expires_at));
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
select cron.schedule('log-expired-access', '15 10 * * *', 'select public.log_expired_access()');

-- ============================================================================ API

grant execute on function
  public.is_admin(), public.is_console(), public.can(text, uuid), public.can_person(text, uuid),
  public.my_events(text), public.is_officer(),
  public.grant_access(uuid, text[], text, text, uuid, timestamptz, text),
  public.revoke_access(uuid[]), public.restore_access(uuid[]), public.set_admin(uuid, boolean, text)
  to authenticated;
