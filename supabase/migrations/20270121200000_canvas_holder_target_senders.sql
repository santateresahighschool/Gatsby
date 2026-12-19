-- The Canvas connection belongs to the teacher who pasted the token (ADR 0079). Only that holder changes or removes it,
-- picks the Canvas assignment grades go to, and may let other admins send grades. A granted admin never sees the token.
-- Codes: not_an_admin, not_connected, not_token_holder, bad_assignment, bad_sender.

alter table public.school_canvas
  add column if not exists target_assignment_id bigint check (target_assignment_id is null or target_assignment_id > 0),
  add column if not exists target_assignment_name text check (target_assignment_name is null or length(target_assignment_name) between 1 and 200);
grant select (target_assignment_id, target_assignment_name, connected_by) on public.school_canvas to authenticated;

create table if not exists public.school_canvas_senders (
  school_id uuid not null references public.schools (id) on delete cascade,
  person_id uuid not null,
  granted_by uuid references public.people (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (school_id, person_id),
  foreign key (person_id, school_id) references public.people (id, school_id) on delete cascade
);
alter table public.school_canvas_senders enable row level security;
revoke all on public.school_canvas_senders from anon, authenticated;
grant all on public.school_canvas_senders to service_role;

-- The signed-in admin's person id in the current school.
create or replace function public._canvas_me() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.person_id from public.memberships m
   where m.auth_user_id = auth.uid() and m.school_id = (select public.current_school_id())
$$;
revoke all on function public._canvas_me() from public, anon, authenticated;

-- Holder only: an admin who is not the person who connected Canvas is refused. A row with no holder (the holder left)
-- can be taken over by any admin.
create or replace function public._canvas_require_holder() returns void
language plpgsql security definer set search_path = '' as $$
declare v_by uuid; v_found boolean;
begin
  if not (select public.is_admin()) then raise exception 'not_an_admin'; end if;
  select connected_by, true into v_by, v_found from public.school_canvas where school_id = (select public.current_school_id());
  if not coalesce(v_found, false) then raise exception 'not_connected'; end if;
  if v_by is not null and v_by is distinct from (select public._canvas_me()) then raise exception 'not_token_holder'; end if;
end $$;
revoke all on function public._canvas_require_holder() from public, anon, authenticated;

create or replace function public.save_school_canvas(p_base_url text, p_course_id bigint, p_course_name text, p_token_sealed text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := lower(trim(trailing '/' from trim(coalesce(p_base_url, ''))));
  v_by uuid; v_found boolean;
begin
  if not (select public.is_admin()) then raise exception 'not_an_admin'; end if;
  select connected_by, true into v_by, v_found from public.school_canvas where school_id = (select public.current_school_id());
  if coalesce(v_found, false) and v_by is not null and v_by is distinct from (select public._canvas_me()) then
    raise exception 'not_token_holder';
  end if;
  if v_url !~ '^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' or length(v_url) > 120 then raise exception 'bad_canvas_url'; end if;
  if p_course_id is null or p_course_id <= 0 or length(trim(coalesce(p_course_name, ''))) = 0 then raise exception 'bad_course'; end if;
  insert into public.school_canvas (school_id, base_url, course_id, course_name, token_sealed, connected_by)
  values ((select public.current_school_id()), v_url, p_course_id, left(trim(p_course_name), 200), p_token_sealed, (select public._canvas_me()))
  on conflict (school_id) do update
     set base_url = excluded.base_url, course_name = excluded.course_name, token_sealed = excluded.token_sealed,
         connected_by = excluded.connected_by, validated_at = now(),
         -- a new course has other assignments, so the pick starts over
         target_assignment_id = case when public.school_canvas.course_id = excluded.course_id and public.school_canvas.base_url = excluded.base_url then public.school_canvas.target_assignment_id end,
         target_assignment_name = case when public.school_canvas.course_id = excluded.course_id and public.school_canvas.base_url = excluded.base_url then public.school_canvas.target_assignment_name end,
         course_id = excluded.course_id;
end $$;

-- Disconnecting deletes the sealed token with the row, and with it every grant to send.
create or replace function public.remove_school_canvas() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_admin()) then raise exception 'not_an_admin'; end if;
  perform public._canvas_require_holder();
  delete from public.school_canvas_senders where school_id = (select public.current_school_id());
  delete from public.school_canvas where school_id = (select public.current_school_id());
end $$;

-- The assignment grades will go to. The server read its name from Canvas before calling; null clears the pick.
create or replace function public.set_canvas_target(p_assignment_id bigint, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._canvas_require_holder();
  if p_assignment_id is not null and (p_assignment_id <= 0 or length(trim(coalesce(p_name, ''))) = 0) then raise exception 'bad_assignment'; end if;
  update public.school_canvas
     set target_assignment_id = p_assignment_id, target_assignment_name = left(nullif(trim(p_name), ''), 200)
   where school_id = (select public.current_school_id());
end $$;

-- Lets another active admin of this school send grades, or takes it back. Never the holder (who always can).
create or replace function public.set_canvas_sender(p_person uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_school uuid := (select public.current_school_id());
begin
  perform public._canvas_require_holder();
  if p_person is null or p_person = (select public._canvas_me())
     or not exists (select 1 from public.people where id = p_person and school_id = v_school and is_admin and role = 'staff' and status = 'active') then
    raise exception 'bad_sender';
  end if;
  if p_on then
    insert into public.school_canvas_senders (school_id, person_id, granted_by) values (v_school, p_person, (select public._canvas_me()))
    on conflict (school_id, person_id) do nothing;
  else
    delete from public.school_canvas_senders where school_id = v_school and person_id = p_person;
  end if;
end $$;

-- What the Canvas panel and the grade sender need to know about the signed-in admin, in one read: who holds the
-- connection, the target, whether this admin may send grades and (for the holder) who else may. Never the token.
create or replace function public.canvas_access() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_school uuid := (select public.current_school_id());
  c public.school_canvas; v_me uuid := (select public._canvas_me()); v_holder boolean; v_granted boolean;
begin
  if not (select public.is_admin()) then raise exception 'not_an_admin'; end if;
  select * into c from public.school_canvas where school_id = v_school;
  if not found then return jsonb_build_object('connected', false); end if;
  v_holder := c.connected_by is null or c.connected_by = v_me;
  v_granted := exists (select 1 from public.school_canvas_senders where school_id = v_school and person_id = v_me);
  return jsonb_build_object(
    'connected', true, 'course_name', c.course_name, 'holder', v_holder, 'can_send', v_holder or v_granted,
    'holder_name', (select full_name from public.people where id = c.connected_by),
    'target', case when c.target_assignment_id is null then null else jsonb_build_object('id', c.target_assignment_id, 'name', c.target_assignment_name) end,
    'admins', case when not v_holder then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name, 'can_send', s.person_id is not null) order by p.full_name)
        from public.people p left join public.school_canvas_senders s on s.person_id = p.id and s.school_id = v_school
       where p.school_id = v_school and p.is_admin and p.role = 'staff' and p.status = 'active' and p.id is distinct from v_me), '[]'::jsonb) end);
end $$;

-- The one check a grade-sending screen makes: the holder, or an admin the holder granted.
create or replace function public.can_send_canvas_grades() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select public.is_admin()) and exists (
    select 1 from public.school_canvas c
     where c.school_id = (select public.current_school_id())
       and (c.connected_by is null or c.connected_by = (select public._canvas_me())
            or exists (select 1 from public.school_canvas_senders s where s.school_id = c.school_id and s.person_id = (select public._canvas_me()))))
$$;

revoke all on function public.set_canvas_target(bigint, text), public.set_canvas_sender(uuid, boolean), public.canvas_access(),
  public.can_send_canvas_grades(), public.save_school_canvas(text, bigint, text, text), public.remove_school_canvas()
  from public, anon, authenticated;
grant execute on function public.set_canvas_target(bigint, text), public.set_canvas_sender(uuid, boolean), public.canvas_access(),
  public.can_send_canvas_grades(), public.save_school_canvas(text, bigint, text, text), public.remove_school_canvas() to authenticated;
