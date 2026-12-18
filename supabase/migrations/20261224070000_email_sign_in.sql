-- Email-code sign-in (ADR 0027). A signed-out visitor may ask whether an address can sign in before
-- Supabase sends it a code, so strangers cannot spend the email quota, and may read the next
-- fourteen days of published shifts (title, time, open spots, never people) for the front page.

create table if not exists public.sign_in_attempts (
  id bigint generated always as identity primary key,
  email text not null,
  ip_hash text not null,
  kind text not null check (kind in ('check', 'send')),
  at timestamptz not null default now()
);
create index if not exists sign_in_attempts_email on public.sign_in_attempts (email, kind, at);
create index if not exists sign_in_attempts_ip on public.sign_in_attempts (ip_hash, kind, at);
alter table public.sign_in_attempts enable row level security;

-- Returns {status, retry_at}. status is ok, domain_not_allowed, disabled or throttled.
-- Order matches claim_person(): an exact roster email wins, then the school's domains.
-- Limits: 5 sends per email per hour; 200 checks per ip_hash per hour (loose, a class shares one address).
create or replace function public.sign_in_check(p_email text, p_ip_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(trailing '.' from trim(coalesce(p_email, ''))));
  v_domain text;
  v_person public.people;
  v_count integer;
  v_oldest timestamptz;
begin
  delete from public.sign_in_attempts where at < now() - interval '1 day';

  select count(*), min(at) into v_count, v_oldest from public.sign_in_attempts
   where ip_hash = p_ip_hash and kind = 'check' and at > now() - interval '1 hour';
  if v_count >= 200 then
    return jsonb_build_object('status', 'throttled', 'retry_at', v_oldest + interval '1 hour');
  end if;
  insert into public.sign_in_attempts (email, ip_hash, kind) values (v_email, p_ip_hash, 'check');

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s.]+$' then
    return jsonb_build_object('status', 'domain_not_allowed');
  end if;

  select * into v_person from public.people where email = v_email order by created_at limit 1;
  if found then
    if v_person.status = 'disabled' then return jsonb_build_object('status', 'disabled'); end if;
  else
    v_domain := split_part(v_email, '@', 2);
    if not exists (select 1 from public.schools
                    where v_domain = any (student_domains) or v_domain = any (staff_domains)) then
      return jsonb_build_object('status', 'domain_not_allowed');
    end if;
  end if;

  select count(*), min(at) into v_count, v_oldest from public.sign_in_attempts
   where email = v_email and kind = 'send' and at > now() - interval '1 hour';
  if v_count >= 5 then
    return jsonb_build_object('status', 'throttled', 'retry_at', v_oldest + interval '1 hour');
  end if;
  insert into public.sign_in_attempts (email, ip_hash, kind) values (v_email, p_ip_hash, 'send');
  return jsonb_build_object('status', 'ok');
end $$;

-- Published shifts in the next 14 days with room left. Nothing about people.
create or replace function public.front_page_shifts() returns table (
  id uuid, title text, starts_at timestamptz, open_spots integer
)
language sql stable security definer set search_path = '' as $$
  select s.id, e.title, s.starts_at, s.capacity - s.confirmed_count
    from public.shifts s
    join public.events e on e.id = s.event_id and e.school_id = s.school_id
   where e.archived_at is null
     and s.starts_at >= now() and s.starts_at < now() + interval '14 days'
     and (s.publish_at is null or s.publish_at <= now())
     and s.capacity > s.confirmed_count
   order by s.starts_at
   limit 6
$$;

-- New functions are executable by everyone until revoked; only these two are meant for signed-out visitors.
revoke all on function public.sign_in_check(text, text), public.front_page_shifts() from public, anon, authenticated;
grant execute on function public.sign_in_check(text, text), public.front_page_shifts() to anon, authenticated;
