-- A school's Canvas connection and where the school heard about Gatsby (ADR 0056).
--
-- school_canvas holds one row per school: the Canvas site, the course Gatsby manages hours in, and the admin's access
-- token. The token column is sealed by the server before it is written (AES-GCM, see src/features/canvas/seal.ts) and
-- is never granted to a signed-in user: the browser can read which course is connected and when it was checked, and
-- nothing else. Only the server's service role reads the token, for the Canvas worker.
-- Codes: not_an_admin, bad_canvas_url, bad_course.

create table if not exists public.school_canvas (
  school_id uuid primary key references public.schools (id) on delete cascade,
  base_url text not null check (base_url ~ '^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' and length(base_url) <= 120),
  course_id bigint not null check (course_id > 0),
  course_name text not null check (length(trim(course_name)) > 0 and length(course_name) <= 200),
  token_sealed text not null check (length(token_sealed) between 20 and 2000),
  connected_by uuid references public.people (id) on delete set null,
  validated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.school_canvas enable row level security;
revoke all on public.school_canvas from anon, authenticated;
grant select (school_id, base_url, course_id, course_name, validated_at) on public.school_canvas to authenticated;
grant all on public.school_canvas to service_role;
drop policy if exists school_canvas_read on public.school_canvas;
create policy school_canvas_read on public.school_canvas for select to authenticated
  using ((select public.is_admin()) and school_id = (select public.current_school_id()));

create or replace function public.save_school_canvas(p_base_url text, p_course_id bigint, p_course_name text, p_token_sealed text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := lower(trim(trailing '/' from trim(coalesce(p_base_url, ''))));
begin
  if not (select public.is_admin()) then raise exception 'not_an_admin'; end if;
  if v_url !~ '^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' or length(v_url) > 120 then raise exception 'bad_canvas_url'; end if;
  if p_course_id is null or p_course_id <= 0 or length(trim(coalesce(p_course_name, ''))) = 0 then raise exception 'bad_course'; end if;
  insert into public.school_canvas (school_id, base_url, course_id, course_name, token_sealed, connected_by)
  values ((select public.current_school_id()), v_url, p_course_id, left(trim(p_course_name), 200), p_token_sealed,
          (select m.person_id from public.memberships m where m.auth_user_id = auth.uid() and m.school_id = (select public.current_school_id())))
  on conflict (school_id) do update
     set base_url = excluded.base_url, course_id = excluded.course_id, course_name = excluded.course_name,
         token_sealed = excluded.token_sealed, connected_by = excluded.connected_by, validated_at = now();
end $$;

-- Disconnecting deletes the sealed token with the row.
create or replace function public.remove_school_canvas() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_admin()) then raise exception 'not_an_admin'; end if;
  delete from public.school_canvas where school_id = (select public.current_school_id());
end $$;

revoke all on function public.save_school_canvas(text, bigint, text, text), public.remove_school_canvas() from public, anon, authenticated;
grant execute on function public.save_school_canvas(text, bigint, text, text), public.remove_school_canvas() to authenticated;

-- The article a school came from, a short slug, set once by the admin who starts the school. An unknown shape is
-- ignored rather than refused, because it never decides anything.
alter table public.schools add column if not exists source text check (source is null or source ~ '^[a-z0-9-]{1,80}$');

create or replace function public.set_school_source(p_source text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_admin()) then raise exception 'not_an_admin'; end if;
  if p_source is null or p_source !~ '^[a-z0-9-]{1,80}$' then return; end if;
  update public.schools set source = p_source where id = (select public.current_school_id()) and source is null;
end $$;

revoke all on function public.set_school_source(text) from public, anon, authenticated;
grant execute on function public.set_school_source(text) to authenticated;
