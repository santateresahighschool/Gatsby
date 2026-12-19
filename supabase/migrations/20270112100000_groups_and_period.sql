-- Students carry a class period and any number of adviser-made groups (ASB exec, class officers, a table group).
-- The groups table is the one access-core already made (events and grants scope to it); this adds who is in one.
-- Additive only. A student reports the groups they are in when they join; the adviser confirms or removes each
-- one, and everything that filters by group reads confirmed rows only. join_with_link keeps its shape and gains a
-- period and group picks by wrapping the earlier body, so no existing caller changes. Raises not_a_teacher,
-- bad_group_name, group_exists, group_not_found, person_not_found, bad_period, not_signed_in, not_a_student or bad_name.

alter table public.people add column if not exists period smallint check (period between 0 and 9);

-- confirmed_at is null while the student's own claim waits for the adviser.
create table if not exists public.group_members (
  group_id uuid not null,
  person_id uuid not null,
  school_id uuid not null,
  self_reported boolean not null default false,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (group_id, person_id),
  foreign key (group_id, school_id) references public.groups (id, school_id) on delete cascade,
  foreign key (person_id, school_id) references public.people (id, school_id) on delete cascade
);
create index if not exists group_members_person on public.group_members (person_id);
create index if not exists group_members_school on public.group_members (school_id, group_id);

alter table public.group_members enable row level security;
revoke all on public.group_members from anon, authenticated;
grant select on public.group_members to authenticated;
grant all on public.group_members to service_role;

drop policy if exists group_members_read on public.group_members;
create policy group_members_read on public.group_members for select to authenticated
  using (school_id = (select public.current_school_id())
         and ((select public.is_teacher()) or person_id = (select public.current_person_id())));

-- ============================================================================ adviser

create or replace function public.group_create(p_name text) returns public.groups
language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')); v_row public.groups;
begin
  if not (select public.is_teacher()) then raise exception 'not_a_teacher'; end if;
  if length(v_name) not between 2 and 40 then raise exception 'bad_group_name'; end if;
  if exists (select 1 from public.groups where school_id = (select public.current_school_id()) and lower(name) = lower(v_name) and archived_at is null) then
    raise exception 'group_exists';
  end if;
  begin
    insert into public.groups (school_id, name) values ((select public.current_school_id()), v_name) returning * into v_row;
  exception when unique_violation then raise exception 'group_exists';  -- a retired group of that name is still on file
  end;
  return v_row;
end $$;

-- Retiring a group hides it from the join page and the filters; its rows stay as history (access-core's own archive).
create or replace function public.group_archive(p_group_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_teacher()) then raise exception 'not_a_teacher'; end if;
  update public.groups set archived_at = coalesce(archived_at, now()) where id = p_group_id and school_id = (select public.current_school_id());
  if not found then raise exception 'group_not_found'; end if;
end $$;

-- p_on true puts people in the group and confirms anyone who only claimed it; false takes them out. Idempotent, and
-- its own inverse. Returns how many people it changed.
create or replace function public.group_set_members(p_group_id uuid, p_person_ids uuid[], p_on boolean) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_school uuid := (select public.current_school_id()); v_n integer;
begin
  if not (select public.is_teacher()) then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.groups where id = p_group_id and school_id = v_school and archived_at is null) then raise exception 'group_not_found'; end if;
  if p_on then
    insert into public.group_members (group_id, person_id, school_id, confirmed_at)
    select p_group_id, p.id, v_school, now() from public.people p
     where p.school_id = v_school and p.id = any (p_person_ids) and p.role = 'student'
    on conflict (group_id, person_id) do update set confirmed_at = coalesce(public.group_members.confirmed_at, now())
      where public.group_members.confirmed_at is null;
  else
    delete from public.group_members where group_id = p_group_id and school_id = v_school and person_id = any (p_person_ids);
  end if;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ============================================================================ student

-- Claims groups for the caller: rows wait for the adviser and never touch a membership the adviser already confirmed.
create or replace function public._claim_groups(p_person public.people, p_group_ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  insert into public.group_members (group_id, person_id, school_id, self_reported)
  select g.id, p_person.id, p_person.school_id, true from public.groups g
   where g.school_id = p_person.school_id and g.archived_at is null and g.id = any (p_group_ids[1:20])
  on conflict do nothing
$$;

-- The caller's own profile after joining: a name only while it is still the email, the class period, and group claims.
-- This is also how a student who joined before names were asked for is asked on their next open.
create or replace function public.set_my_profile(p_name text default null, p_period integer default null, p_group_ids uuid[] default null)
returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_name text := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  if p_name is not null and (v_name is null or length(v_name) not between 2 and 80) then raise exception 'bad_name'; end if;
  if p_period is not null and p_period not between 0 and 9 then raise exception 'bad_period'; end if;
  update public.people set
      full_name = case when v_name is not null and lower(full_name) = email then v_name else full_name end,
      period = coalesce(p_period, period)
   where id = v_p.id returning * into v_p;
  perform public._claim_groups(v_p, p_group_ids);
  return v_p;
end $$;

-- ============================================================================ join

do $$ begin
  if to_regprocedure('public.join_with_link(text,integer,text)') is not null then
    alter function public.join_with_link(text, integer, text) rename to _join_core;
  end if;
end $$;
revoke all on function public._join_core(text, integer, text) from public, anon, authenticated;

create or replace function public.join_with_link(p_token text, p_grade integer default null, p_name text default null,
                                                 p_period integer default null, p_group_ids uuid[] default null)
returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_p public.people;
begin
  if p_period is not null and p_period not between 0 and 9 then raise exception 'bad_period'; end if;
  v_p := public._join_core(p_token, p_grade, p_name);
  if v_p.role = 'student' and v_p.status = 'active' then
    update public.people set period = coalesce(p_period, period) where id = v_p.id returning * into v_p;
    perform public._claim_groups(v_p, p_group_ids);
  end if;
  return v_p;
end $$;

-- The join page also lists the school's groups so a student can pick theirs.
create or replace function public.join_link_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.join_links; v_name text;
begin
  select * into v_link from public.join_links where token = p_token and revoked_at is null;
  if not found then raise exception 'link_invalid'; end if;
  select name into v_name from public.schools where id = v_link.school_id;
  return jsonb_build_object(
    'name', v_name,
    'kind', v_link.kind,
    'member', exists (select 1 from public.memberships m
                       where m.auth_user_id = auth.uid() and m.school_id = v_link.school_id),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by lower(g.name))
                          from public.groups g where g.school_id = v_link.school_id and g.archived_at is null), '[]'::jsonb));
end $$;

revoke all on function public.group_create(text), public.group_archive(uuid), public.group_set_members(uuid, uuid[], boolean),
  public._claim_groups(public.people, uuid[]), public.set_my_profile(text, integer, uuid[]),
  public.join_with_link(text, integer, text, integer, uuid[]) from public, anon, authenticated;
grant execute on function public.group_create(text), public.group_archive(uuid), public.group_set_members(uuid, uuid[], boolean),
  public.set_my_profile(text, integer, uuid[]), public.join_with_link(text, integer, text, integer, uuid[]) to authenticated;
