-- Cron and integrity fixes from the database audit.

-- ===================================================================== enqueue-reminders ran from two migrations
-- texts.sql scheduled it hourly at :05 and texts_textbelt.sql again every five minutes. Drop every job that
-- calls it, then schedule exactly one.
do $$
declare j record;
begin
  for j in select jobid from cron.job where command ilike '%enqueue_reminders%' or jobname = 'enqueue-reminders' loop
    perform cron.unschedule(j.jobid);
  end loop;
end $$;
select cron.schedule('enqueue-reminders', '*/5 * * * *', 'select public.enqueue_reminders()');

-- ===================================================================== dead timezone fallback
-- schools.timezone is not null, so the Los Angeles fallback never ran and only hid a missing school.
create or replace function public._paper_month(p_school uuid, p_at timestamptz) returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', p_at at time zone (select timezone from public.schools where id = p_school))::date
$$;

-- ===================================================================== high school grades only
-- Rows outside 9 to 12 would block the constraint, so it is added NOT VALID (every new write is checked) and
-- validated when the data allows it; a school that holds stray grades keeps working until an admin fixes them.
alter table public.people drop constraint if exists people_grade_check;
alter table public.people add constraint people_grade_check check (grade between 9 and 12) not valid;
do $$
begin
  alter table public.people validate constraint people_grade_check;
exception when check_violation then
  raise notice 'people_grade_check left NOT VALID: some people hold a grade outside 9 to 12';
end $$;

-- ===================================================================== my_shift_outcomes under several memberships
-- The view runs with its owner's rights, filtered to the caller. A login can hold a person in several schools,
-- so it also pins the shift's school to the active one: one school's history never shows in another.
create or replace view public.my_shift_outcomes as
select g.id as signup_id, s.id as shift_id, e.title, e.location, s.starts_at, s.ends_at, g.slot, g.review_status,
       case when c.hours is not null then 'credited'
            when g.review_status = 'absent' then 'absent'
            else 'waiting' end as outcome,
       coalesce(c.hours, 0)::numeric(8,2) as hours_credited,
       se.checked_in_at, se.checked_out_at,
       d.id as dispute_id, d.status as dispute_status,
       (s.starts_at <= now() and g.slot = 'confirmed' and c.hours is null and d.id is null) as can_dispute
  from public.signups g
  join public.shifts s on s.id = g.shift_id
  join public.events e on e.id = s.event_id
  left join public.sessions se on se.signup_id = g.id
  left join public.hours_requests d on d.signup_id = g.id
  left join lateral (
    select sum(h.hours) as hours from public.hours_entries h where h.signup_id = g.id and h.voided_at is null
  ) c on true
 where g.person_id = (select public.current_person_id())
   and s.school_id = (select public.current_school_id())
   and g.state = 'active';
