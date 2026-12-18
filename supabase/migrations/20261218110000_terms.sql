-- Terms: hours count per term, no carry-over. Each school keeps non-overlapping terms.

create extension if not exists btree_gist with schema extensions;

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  unique (school_id, name),
  unique (id, school_id),
  check (ends_on >= starts_on),
  constraint terms_no_overlap exclude using gist (
    school_id with =, daterange(starts_on, ends_on, '[]') with &&)
);

alter table public.terms enable row level security;
grant select on public.terms to authenticated;
grant insert (school_id, name, starts_on, ends_on), update (name, starts_on, ends_on), delete
  on public.terms to authenticated;
create policy terms_read on public.terms for select to authenticated
  using (school_id = public.current_school_id());
create policy terms_insert on public.terms for insert to authenticated
  with check (public.is_teacher() and school_id = public.current_school_id());
create policy terms_update on public.terms for update to authenticated
  using (public.is_teacher() and school_id = public.current_school_id())
  with check (school_id = public.current_school_id());
create policy terms_delete on public.terms for delete to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());

insert into public.terms (school_id, name, starts_on, ends_on)
select id, 'Fall 2026', date '2026-08-01', date '2026-12-17' from public.schools
union all
select id, 'Spring 2027', date '2026-12-18', date '2027-06-30' from public.schools;

-- The term a moment belongs to: the latest term started by then (school-local date), else the earliest.
create function public.term_for(p_school uuid, p_at timestamptz default now()) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select t.id from public.terms t join public.schools s on s.id = t.school_id
      where t.school_id = p_school and t.starts_on <= (p_at at time zone s.timezone)::date
      order by t.starts_on desc limit 1),
    (select t.id from public.terms t where t.school_id = p_school order by t.starts_on limit 1))
$$;

create function public.current_term_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select public.term_for(public.current_school_id())
$$;

-- Every ledger row carries its term, taken from the shift start (else effective_at).
alter table public.hours_entries add column term_id uuid;
alter table public.hours_entries add constraint hours_entries_term_fk
  foreign key (term_id, school_id) references public.terms (id, school_id);

create function public.hours_entries_set_term() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_at timestamptz;
begin
  select s.starts_at into v_at from public.signups g join public.shifts s on s.id = g.shift_id
   where g.id = new.signup_id;
  new.term_id := public.term_for(new.school_id, coalesce(v_at, new.effective_at));
  if new.term_id is null then raise exception 'no_term'; end if;
  return new;
end $$;
create trigger hours_entries_set_term before insert on public.hours_entries
  for each row execute function public.hours_entries_set_term();

alter table public.hours_entries disable trigger hours_entries_immutable;
update public.hours_entries h
   set term_id = public.term_for(h.school_id, coalesce(
     (select s.starts_at from public.signups g join public.shifts s on s.id = g.shift_id where g.id = h.signup_id),
     h.effective_at));
alter table public.hours_entries enable trigger hours_entries_immutable;
alter table public.hours_entries alter column term_id set not null;
create index hours_term on public.hours_entries (term_id);

-- person_hours is the current term only; person_term_hours has every term.
create or replace view public.person_hours with (security_invoker = true) as
select p.id as person_id, p.school_id, p.full_name, p.grade,
       coalesce(sum(h.hours) filter (where h.voided_at is null and h.effective_at <= now()), 0)::numeric(8,2) as hours,
       public.term_for(p.school_id) as term_id
  from public.people p
  left join public.hours_entries h on h.person_id = p.id and h.term_id = public.term_for(p.school_id)
 where p.role = 'student'
 group by p.id;

create view public.person_term_hours with (security_invoker = true) as
select p.id as person_id, p.school_id, t.id as term_id,
       coalesce(sum(h.hours) filter (where h.voided_at is null and h.effective_at <= now()), 0)::numeric(8,2) as hours
  from public.people p
  join public.terms t on t.school_id = p.school_id
  left join public.hours_entries h on h.person_id = p.id and h.term_id = t.id
 where p.role = 'student'
 group by p.id, t.id;
grant select on public.person_term_hours to authenticated;

create or replace function public.leaderboard(p_grade smallint default null)
returns table (person_id uuid, full_name text, grade smallint, hours numeric, rank bigint)
language sql stable security definer set search_path = '' as $$
  select ph.person_id, ph.full_name, ph.grade, ph.hours,
         rank() over (order by ph.hours desc)
    from public.person_hours ph
    join public.people p on p.id = ph.person_id and p.status = 'active'
   where ph.school_id = public.current_school_id() and (p_grade is null or ph.grade = p_grade)
     and exists (select 1 from public.people me where me.auth_user_id = auth.uid() and me.status = 'active')
   order by ph.hours desc, ph.full_name
$$;

alter table public.schools alter column hours_goal set default 25;
update public.schools set hours_goal = 25 where hours_goal = 40;

revoke all on function public.term_for(uuid, timestamptz), public.current_term_id(),
  public.hours_entries_set_term() from public, anon, authenticated;
grant execute on function public.term_for(uuid, timestamptz), public.current_term_id() to authenticated;
