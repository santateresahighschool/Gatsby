-- Schools are the tenant; people are the roster plus staff. Role comes from
-- school config and the roster (ADR 0003). No passwords live here.

create extension if not exists pgcrypto with schema extensions;

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  timezone text not null default 'America/Los_Angeles',
  student_domains text[] not null default '{}',
  staff_domains text[] not null default '{}',
  hours_goal numeric(6,2) not null default 40 check (hours_goal > 0),
  grades smallint[] not null default '{9,10,11,12}',
  bell_schedule jsonb not null default '[]',
  no_school_dates date[] not null default '{}',
  branding jsonb not null default '{}',
  checkin_opens_minutes smallint not null default 15 check (checkin_opens_minutes >= 0),
  created_at timestamptz not null default now()
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  auth_user_id uuid unique references auth.users (id) on delete set null,
  email text not null check (email = lower(email)),
  full_name text not null check (length(trim(full_name)) > 0),
  role text not null check (role in ('student', 'teacher')),
  status text not null default 'active' check (status in ('active', 'pending', 'disabled')),
  grade smallint check (grade between 1 and 12),
  created_at timestamptz not null default now(),
  unique (school_id, email),
  unique (id, school_id),
  check ((role = 'student') = (grade is not null))
);

-- Who is asking. Security definer so RLS policies can call them without recursion.
create function public.current_person_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.people where auth_user_id = auth.uid()
$$;

create function public.current_school_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select school_id from public.people where auth_user_id = auth.uid()
$$;

create function public.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'teacher' and status = 'active'
                   from public.people where auth_user_id = auth.uid()), false)
$$;

-- Called by the UI right after Google sign-in. Links the auth user to a roster
-- row, creates a pending teacher for an unknown staff-domain email, and refuses
-- everyone else with a named error the UI turns into warm copy.
create function public.claim_person() returns public.people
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

  v_domain := split_part(v_email, '@', 2);
  select * into v_school from public.schools
   where v_domain = any (student_domains) or v_domain = any (staff_domains) limit 1;
  if not found then raise exception 'domain_not_allowed'; end if;

  select * into v_person from public.people
   where school_id = v_school.id and email = v_email;
  if found then
    if v_person.status = 'disabled' then raise exception 'account_disabled'; end if;
    if v_person.auth_user_id is not null then raise exception 'email_already_claimed'; end if;
    update public.people set auth_user_id = v_uid where id = v_person.id returning * into v_person;
    return v_person;
  end if;

  if v_domain = any (v_school.staff_domains) then
    insert into public.people (school_id, auth_user_id, email, full_name, role, status)
    values (v_school.id, v_uid, v_email,
            coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', v_email), 'teacher', 'pending')
    returning * into v_person;
    return v_person;
  end if;

  raise exception 'not_on_roster';
end $$;
