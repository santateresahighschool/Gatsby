-- Per-school subdomains (ADR 0055): a school's app lives at <slug>.<root domain>. The slug column already existed
-- (unique, never shown); it is now the subdomain, so it gets a shape (lowercase letters, digits and single hyphens,
-- 2 to 20 characters, not starting or ending with a hyphen) and a reserved list. Existing rows that do not fit
-- are rewritten to initials of their name ("Evergreen Valley High School" becomes evhs); sths already fits.

create or replace function public.reserved_school_slug(p text) returns boolean
language sql immutable set search_path = '' as $$
  select p = any (array[
    'www', 'app', 'api', 'admin', 'daisy', 'gatsby', 'ourgatsby', 'mail', 'email', 'smtp', 'imap', 'pop', 'ftp', 'ssh',
    'git', 'vpn', 'ns', 'ns1', 'ns2', 'dns', 'cdn', 'static', 'assets', 'media', 'img', 'status', 'help', 'support',
    'docs', 'blog', 'dev', 'test', 'staging', 'demo', 'preview', 'beta', 'auth', 'login', 'signin', 'sign-in', 'signup',
    'start', 'pricing', 'guides', 'privacy', 'terms', 'billing', 'dashboard', 'console', 'root', 'localhost', 'schools',
    'school', 'hello', 'info', 'noreply', 'resend', 'supabase', 'vercel'
  ])
$$;

create or replace function public.valid_school_slug(p text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p ~ '^[a-z0-9][a-z0-9-]{0,18}[a-z0-9]$' and p !~ '--' and not public.reserved_school_slug(p), false)
$$;

-- Initials of the words in a name: "Evergreen Valley High School" is evhs. A name with one word, or none that fit,
-- falls back to the word's first letters, and a clash or reserved word gets the next free number on the end.
create or replace function public.suggest_school_slug(p_name text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_words text[] := coalesce((select array_agg(m[1]) from regexp_matches(lower(coalesce(p_name, '')), '([a-z0-9]+)', 'g') m), '{}');
  v_base text;
  v_slug text;
  v_n integer := 1;
begin
  select coalesce(string_agg(left(w, 1), ''), '') into v_base from unnest(v_words) w;
  if length(v_base) < 2 then v_base := coalesce(left(array_to_string(v_words, ''), 4), ''); end if;
  if length(v_base) < 2 then v_base := 'school'; end if;
  v_base := left(v_base, 17);
  v_slug := v_base;
  while not public.valid_school_slug(v_slug) or exists (select 1 from public.schools where slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || v_n;
  end loop;
  return v_slug;
end $$;

revoke all on function public.suggest_school_slug(text) from public, anon, authenticated;

-- One rewrite for every row that does not fit, oldest first so the earliest school keeps the plainest slug.
do $$
declare r record;
begin
  for r in select id, name from public.schools where not public.valid_school_slug(slug) order by created_at, id loop
    update public.schools set slug = public.suggest_school_slug(r.name) where id = r.id;
  end loop;
end $$;

alter table public.schools drop constraint if exists schools_slug_shape;
alter table public.schools add constraint schools_slug_shape check (public.valid_school_slug(slug));

-- 'free', 'taken' or 'bad', for the start form's live check and the proxy's unknown-address page. Open to
-- signed-out callers because the answer is already public the moment a school has an address.
create or replace function public.school_slug_status(p_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when not public.valid_school_slug(lower(coalesce(p_slug, ''))) then 'bad'
    when exists (select 1 from public.schools where slug = lower(p_slug)) then 'taken'
    else 'free'
  end
$$;

revoke all on function public.school_slug_status(text) from public, anon, authenticated;
grant execute on function public.school_slug_status(text) to anon, authenticated;

-- create_school picks the address: the form sends one, a caller that sends none gets the initials of the name.
-- Codes are as before plus bad_slug and slug_taken.
drop function if exists public.create_school(text, text, boolean);
create or replace function public.create_school(p_name text, p_timezone text, p_attest boolean, p_slug text default null) returns public.people
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(auth.jwt() ->> 'email');
  v_domain text := split_part(lower(auth.jwt() ->> 'email'), '@', 2);
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_slug text := lower(trim(coalesce(p_slug, '')));
  v_school uuid;
  v_person public.people;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if v_domain = '' or public.is_webmail_domain(v_domain) then raise exception 'webmail_domain'; end if;
  if p_attest is distinct from true then raise exception 'attest_required'; end if;
  if p_timezone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'bad_timezone';
  end if;
  if v_name = '' or length(v_name) > 80 then raise exception 'bad_name'; end if;
  if v_slug <> '' and not public.valid_school_slug(v_slug) then raise exception 'bad_slug'; end if;

  -- One login creating at once cannot slip past the cap.
  perform pg_advisory_xact_lock(hashtextextended('create_school:' || v_uid::text, 0));
  if (select count(*) from public.schools where created_by = v_uid) >= 3 then raise exception 'too_many_schools'; end if;

  if v_slug = '' then v_slug := public.suggest_school_slug(v_name); end if;
  begin
    insert into public.schools (slug, name, timezone, student_domains, staff_domains, created_by, terms_version, attested_at)
    values (v_slug, v_name, p_timezone, '{}', array[v_domain], v_uid, '2026-12-18', now())
    returning id into v_school;
  exception when unique_violation then
    raise exception 'slug_taken';
  end;

  update public.people set auth_user_id = null where auth_user_id = v_uid;
  insert into public.people (school_id, auth_user_id, email, full_name, role, is_admin, status)
  values (v_school, v_uid, v_email, coalesce(nullif(trim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''), v_email),
          'staff', true, 'active')
  returning * into v_person;
  return v_person;
end $$;

revoke all on function public.create_school(text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.create_school(text, text, boolean, text) to authenticated;
