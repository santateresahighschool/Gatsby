-- Events are what a teacher plans, shifts are what a student signs up for.
-- Counts on a shift are maintained by triggers under the shift row lock, and a
-- named check constraint is the backstop for capacity (ADR 0004).

create table public.events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  location text not null default '',
  credit_rule text not null default 'fixed' check (credit_rule in ('fixed', 'actual')),
  fixed_hours numeric(4,2) not null default 2 check (fixed_hours > 0),
  drop_in boolean not null default false,
  archived_at timestamptz,
  created_by uuid references public.people (id),
  created_at timestamptz not null default now(),
  unique (id, school_id)
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  school_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity > 0),
  confirmed_count integer not null default 0,
  waitlist_count integer not null default 0,
  grades smallint[],
  publish_at timestamptz,
  close_minutes_before integer not null default 0 check (close_minutes_before >= 0),
  qr_enabled boolean not null default true,
  series_id uuid,
  created_at timestamptz not null default now(),
  foreign key (event_id, school_id) references public.events (id, school_id),
  constraint shifts_ends_after_start check (ends_at > starts_at),
  constraint shifts_confirmed_within_capacity check (confirmed_count between 0 and capacity)
);
create index shifts_school_start on public.shifts (school_id, starts_at);
create index shifts_event on public.shifts (event_id);

-- Per-shift check-in secrets, readable only by teachers. The kiosk code is derived
-- from kiosk_secret; the poster code is fixed and only valid inside the shift window.
create table public.shift_secrets (
  shift_id uuid primary key references public.shifts (id) on delete cascade,
  kiosk_secret text not null default encode(extensions.gen_random_bytes(16), 'hex'),
  poster_code text not null default upper(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 8))
);

create function public.shifts_make_secret() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.shift_secrets (shift_id) values (new.id);
  return new;
end $$;
create trigger shifts_make_secret after insert on public.shifts
  for each row execute function public.shifts_make_secret();
