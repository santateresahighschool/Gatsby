-- Grade curve and confirmed Canvas write batches (ADR 0019, amends ADR 0012 and 0015).
-- The target T is the class median of verified term hours, clamped 15 to 30 h, to the nearest
-- quarter hour. Scores are linear below T and 20 at or above it. A push leaves the database only
-- inside a batch a teacher confirmed. Nothing here calls Canvas and nothing touches Semester 1.

-- ---------- assignment columns, links, pushes ----------

alter table public.canvas_assignments
  add column if not exists target_hours numeric(6,2),
  add column if not exists target_floor numeric(6,2) not null default 15,
  add column if not exists target_ceiling numeric(6,2) not null default 30,
  add column if not exists frozen_at timestamptz,
  add column if not exists freeze_reason text,
  add column if not exists due_at timestamptz,
  add column if not exists canvas_group_id bigint;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'canvas_target_frozen_pair') then
    alter table public.canvas_assignments
      add constraint canvas_target_frozen_pair check ((target_hours is null) = (frozen_at is null)),
      add constraint canvas_target_bounds check (target_floor > 0 and target_ceiling >= target_floor),
      -- Semester 1 "Hours Tracking" stays hand-graded forever.
      add constraint canvas_never_s1 check (canvas_assignment_id is distinct from 1240350);
  end if;
end $$;

alter table public.canvas_links
  add column if not exists enrolled_at timestamptz,
  add column if not exists left_at timestamptz;

create table if not exists public.canvas_push_batches (
  id uuid primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  assignment_id uuid not null references public.canvas_assignments (id) on delete cascade,
  created_by uuid not null references public.people (id),
  undo_of uuid references public.canvas_push_batches (id),
  target_hours numeric(6,2) not null,
  target_state jsonb not null default '{}',
  status text not null default 'previewed' check (status in ('previewed', 'sending', 'done', 'failed', 'undone')),
  before jsonb not null default '{}',
  items jsonb not null default '{}',
  counts jsonb not null default '{}',
  unlinked jsonb not null default '[]',
  canvas_progress_id text,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  send_after timestamptz,
  finished_at timestamptz,
  undone_at timestamptz
);
create index if not exists canvas_push_batches_assignment on public.canvas_push_batches (assignment_id, created_at desc);

alter table public.canvas_pushes
  add column if not exists batch_id uuid references public.canvas_push_batches (id),
  add column if not exists excused boolean not null default false,
  add column if not exists send_score numeric(6,2),
  add column if not exists send_excused boolean not null default false,
  add column if not exists last_sent_excused boolean not null default false,
  add column if not exists last_sent_hours numeric(8,2);

create table if not exists public.canvas_overrides (
  assignment_id uuid not null references public.canvas_assignments (id) on delete cascade,
  person_id uuid not null,
  school_id uuid not null,
  kind text not null check (kind in ('excused', 'fixed')),
  score numeric(6,2) check (score >= 0),
  reason text not null check (length(trim(reason)) > 0),
  set_by uuid not null references public.people (id),
  set_at timestamptz not null default now(),
  primary key (assignment_id, person_id),
  foreign key (person_id, school_id) references public.people (id, school_id) on delete cascade,
  check ((kind = 'fixed') = (score is not null))
);

alter table public.canvas_push_batches enable row level security;
alter table public.canvas_overrides enable row level security;
grant select on public.canvas_push_batches, public.canvas_overrides to authenticated;
drop policy if exists canvas_push_batches_read on public.canvas_push_batches;
create policy canvas_push_batches_read on public.canvas_push_batches for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());
drop policy if exists canvas_overrides_read on public.canvas_overrides;
create policy canvas_overrides_read on public.canvas_overrides for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());

-- ---------- the curve ----------

-- Whole points, rounded half up, never full points below the target (21.9 h of 22 shows 19).
create or replace function public.curve_points(p_hours numeric, p_target numeric, p_points numeric default 20)
returns numeric language sql immutable set search_path = '' as $$
  select case when p_hours >= p_target then p_points
              else least(p_points - 1, floor(p_points * greatest(p_hours, 0) / p_target + 0.5)) end
$$;

create or replace function public._weekdays(p_from date, p_to date) returns integer
language sql immutable set search_path = '' as $$
  select count(*)::integer from generate_series(p_from, p_to, interval '1 day') d where extract(isodow from d) < 6
$$;

create or replace function public._in_send_window(p_school uuid) returns boolean
language sql stable set search_path = '' as $$
  select (now() at time zone s.timezone)::time >= time '07:00' and (now() at time zone s.timezone)::time < time '21:00'
    from public.schools s where s.id = p_school
$$;

-- Now inside 7 a.m. to 9 p.m. school time, else the next 7 a.m.
create or replace function public._send_after(p_school uuid) returns timestamptz
language sql stable set search_path = '' as $$
  select case when (now() at time zone s.timezone)::time >= time '07:00' and (now() at time zone s.timezone)::time < time '21:00' then now()
              when (now() at time zone s.timezone)::time >= time '21:00'
                then (((now() at time zone s.timezone)::date + 1) + time '07:00') at time zone s.timezone
              else ((now() at time zone s.timezone)::date + time '07:00') at time zone s.timezone end
    from public.schools s where s.id = p_school
$$;

-- Active students of the assignment's school with verified term hours, pending hours and curve membership.
-- Staff and teachers are never in it. In the median: linked, still in the course, enrolled within 14 days of term start.
create or replace function public._curve_roster(p_assignment uuid, p_person uuid default null)
returns table (person_id uuid, canvas_user_id bigint, linked boolean, left_course boolean, hours numeric,
               shift_hours numeric, grant_hours numeric, pending_hours numeric, enrolled_on date, in_median boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, cl.canvas_user_id, cl.person_id is not null, cl.left_at is not null,
         coalesce(h.hours, 0), coalesce(h.shift_hours, 0), coalesce(h.grant_hours, 0), coalesce(pd.hours, 0),
         (coalesce(cl.enrolled_at, p.created_at) at time zone s.timezone)::date,
         cl.person_id is not null and cl.left_at is null
           and (coalesce(cl.enrolled_at, p.created_at) at time zone s.timezone)::date <= tm.starts_on + 14
    from public.canvas_assignments a
    join public.schools s on s.id = a.school_id
    join public.terms tm on tm.id = a.term_id
    join public.people p on p.school_id = a.school_id and p.role = 'student' and p.status = 'active'
    left join public.canvas_links cl on cl.person_id = p.id
    left join lateral (
      select sum(he.hours) as hours,
             coalesce(sum(he.hours) filter (where he.kind = 'shift'), 0) as shift_hours,
             coalesce(sum(he.hours) filter (where he.kind <> 'shift'), 0) as grant_hours
        from public.hours_entries he
       where he.person_id = p.id and he.term_id = a.term_id and he.voided_at is null and he.effective_at <= now()) h on true
    left join lateral (
      select sum(case when ev.credit_rule = 'fixed' then coalesce(ev.fixed_hours, 0)
                      else round(extract(epoch from least(coalesce(se.checked_out_at, sh.ends_at), sh.ends_at)
                                                  - greatest(se.checked_in_at, sh.starts_at)) / 3600.0, 2) end) as hours
        from public.signups g
        join public.shifts sh on sh.id = g.shift_id
        join public.events ev on ev.id = sh.event_id
        join public.sessions se on se.signup_id = g.id
       where g.person_id = p.id and g.slot = 'confirmed' and g.state = 'active' and g.review_status = 'pending'
         and sh.ends_at <= now() and public.term_for(a.school_id, sh.starts_at) = a.term_id) pd on true
   where a.id = p_assignment and (p_person is null or p.id = p_person)
$$;

-- Live or frozen target. Until 40% of the term has passed, last term's frozen value is the basis.
create or replace function public._curve_state(p_assignment uuid, out target numeric, out source text,
  out live_median numeric, out members integer, out elapsed numeric, out prior_target numeric)
language plpgsql stable security definer set search_path = '' as $$
declare a public.canvas_assignments; tm public.terms; v_tz text;
begin
  select * into a from public.canvas_assignments where id = p_assignment;
  if not found then raise exception 'assignment_not_found'; end if;
  select * into tm from public.terms where id = a.term_id;
  select timezone into v_tz from public.schools where id = a.school_id;
  elapsed := least(1, greatest(0, ((now() at time zone v_tz)::date - tm.starts_on + 1)::numeric / (tm.ends_on - tm.starts_on + 1)));
  select percentile_cont(0.5) within group (order by r.hours), count(*)::integer into live_median, members
    from public._curve_roster(p_assignment) r where r.in_median;
  select ca.target_hours into prior_target
    from public.canvas_assignments ca join public.terms pt on pt.id = ca.term_id
   where ca.school_id = a.school_id and ca.target_hours is not null and pt.ends_on < tm.starts_on
   order by pt.ends_on desc limit 1;
  if a.target_hours is not null then
    target := a.target_hours; source := 'frozen';
  elsif elapsed < 0.4 and prior_target is not null then
    target := prior_target; source := 'prior';
  else
    target := (round(least(a.target_ceiling, greatest(a.target_floor, coalesce(live_median, 0))) * 4) / 4)::numeric(6,2); source := 'live';
  end if;
end $$;

-- Transfers (enrolled late) get T times their share of school days (weekdays), at least half.
create or replace function public._curve_personal_target(p_target numeric, p_in_median boolean, p_enrolled date, p_start date, p_end date)
returns numeric language sql immutable set search_path = '' as $$
  select case when p_in_median or p_enrolled <= p_start then p_target
              else round(p_target * greatest(0.5, least(1, public._weekdays(greatest(p_enrolled, p_start), p_end)::numeric
                                                           / greatest(1, public._weekdays(p_start, p_end)))) * 4) / 4 end
$$;

-- Score for one student: override, else the curve. Blank (null, not excused) for zero hours until frozen.
create or replace function public._curve_score(p_person uuid, p_assignment uuid, out score numeric, out excused boolean,
  out personal_target numeric, out override_kind text)
language plpgsql stable security definer set search_path = '' as $$
declare a public.canvas_assignments; tm public.terms; st record; r record; ov public.canvas_overrides;
begin
  select * into a from public.canvas_assignments where id = p_assignment;
  select * into tm from public.terms where id = a.term_id;
  select * into st from public._curve_state(p_assignment);
  select * into r from public._curve_roster(p_assignment, p_person);
  excused := false;
  if not found then return; end if;
  personal_target := public._curve_personal_target(st.target, r.in_median, r.enrolled_on, tm.starts_on, tm.ends_on);
  select * into ov from public.canvas_overrides where assignment_id = p_assignment and person_id = p_person;
  if found then
    override_kind := ov.kind;
    if ov.kind = 'excused' then excused := true; else score := ov.score; end if;
  elsif r.hours <= 0 and a.frozen_at is null then
    score := null;
  else
    score := public.curve_points(r.hours, personal_target, a.points_possible);
  end if;
end $$;

-- Teacher-facing reads.
create or replace function public.curve_state(p_assignment uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.canvas_assignments; st record;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into a from public.canvas_assignments where id = p_assignment and school_id = public.current_school_id();
  if not found then raise exception 'assignment_not_found'; end if;
  select * into st from public._curve_state(p_assignment);
  return jsonb_build_object('target', st.target, 'source', st.source, 'median', st.live_median, 'members', st.members,
    'elapsed', round(st.elapsed, 3), 'prior_target', st.prior_target, 'floor', a.target_floor, 'ceiling', a.target_ceiling,
    'frozen_at', a.frozen_at, 'freeze_reason', a.freeze_reason, 'due_at', a.due_at);
end $$;

create or replace function public.curve_target(p_assignment uuid) returns numeric
language sql stable set search_path = '' as $$
  select (public.curve_state(p_assignment) ->> 'target')::numeric
$$;

create or replace function public.curve_score(p_person uuid, p_assignment uuid) returns numeric
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.canvas_assignments where id = p_assignment and school_id = public.current_school_id()) then
    raise exception 'assignment_not_found';
  end if;
  return (select s.score from public._curve_score(p_person, p_assignment) s);
end $$;

-- ---------- recompute uses the curve; pushes stay pending until a confirmed batch ----------

create or replace function public._canvas_recompute(p_person uuid, p_assignment uuid, p_zeros boolean default false)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.canvas_assignments; p public.people; pu public.canvas_pushes; sc record;
  v_hours numeric; v_score numeric; v_blank boolean; v_inflight boolean;
begin
  select * into a from public.canvas_assignments where id = p_assignment;
  if not found then return; end if;
  select * into p from public.people where id = p_person;
  if not found or p.role <> 'student' or p.status <> 'active' or p.school_id <> a.school_id
     or exists (select 1 from public.canvas_links where person_id = p_person and left_at is not null) then
    update public.canvas_pushes set status = 'canceled', updated_at = now()
     where assignment_id = a.id and person_id = p_person and status in ('queued', 'sending');
    return;
  end if;

  select coalesce(sum(hours), 0) into v_hours from public.hours_entries
   where person_id = p_person and term_id = a.term_id and voided_at is null and effective_at <= now();
  select * into sc from public._curve_score(p_person, p_assignment);
  v_score := sc.score;
  v_blank := v_score is null and not sc.excused;
  if v_blank and p_zeros then v_score := 0; v_blank := false; end if;

  select * into pu from public.canvas_pushes where assignment_id = a.id and person_id = p_person for update;
  v_inflight := found and pu.batch_id is not null
    and exists (select 1 from public.canvas_push_batches b where b.id = pu.batch_id and b.status = 'sending');
  if not found then
    if v_blank then return; end if;
    insert into public.canvas_pushes (school_id, assignment_id, person_id, hours, score, excused)
    values (a.school_id, a.id, p_person, v_hours, coalesce(v_score, 0), sc.excused);
  elsif v_inflight or pu.status = 'sending' then
    update public.canvas_pushes set hours = v_hours, score = coalesce(v_score, 0), excused = sc.excused, updated_at = now() where id = pu.id;
  elsif pu.last_sent_at is not null and pu.last_sent_score is not distinct from v_score and pu.last_sent_excused = sc.excused then
    update public.canvas_pushes set hours = v_hours, score = coalesce(v_score, 0), excused = sc.excused,
           status = 'sent', error = null, updated_at = now() where id = pu.id;
  elsif pu.last_sent_at is null and v_blank then
    update public.canvas_pushes set hours = v_hours, score = 0, excused = false,
           status = case when status = 'queued' then 'canceled' else status end, updated_at = now() where id = pu.id;
  else
    update public.canvas_pushes set hours = v_hours, score = coalesce(v_score, 0), excused = sc.excused, status = 'queued', error = null,
           attempts = case when status = 'queued' then attempts else 0 end,
           queued_at = case when status = 'queued' then queued_at else now() end, updated_at = now() where id = pu.id;
  end if;
end $$;

-- ---------- freeze ----------

create or replace function public._freeze_curve(p_assignment uuid, p_reason text) returns public.canvas_assignments
language plpgsql security definer set search_path = '' as $$
declare a public.canvas_assignments; st record;
begin
  select * into st from public._curve_state(p_assignment);
  update public.canvas_assignments set target_hours = st.target, frozen_at = now(), freeze_reason = p_reason
   where id = p_assignment and frozen_at is null returning * into a;
  if not found then raise exception 'already_frozen'; end if;
  perform public._canvas_enqueue_term(p_assignment, false);
  return a;
end $$;

create or replace function public.freeze_curve(p_assignment uuid, p_reason text default null)
returns public.canvas_assignments
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.canvas_assignments where id = p_assignment and school_id = public.current_school_id()) then
    raise exception 'assignment_not_found';
  end if;
  return public._freeze_curve(p_assignment, coalesce(nullif(trim(p_reason), ''), 'manual'));
end $$;

create or replace function public.unfreeze_curve(p_assignment uuid, p_reason text)
returns public.canvas_assignments
language plpgsql security definer set search_path = '' as $$
declare a public.canvas_assignments;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  update public.canvas_assignments set target_hours = null, frozen_at = null, freeze_reason = 'unfrozen: ' || trim(p_reason)
   where id = p_assignment and school_id = public.current_school_id() and frozen_at is not null returning * into a;
  if not found then raise exception 'not_frozen'; end if;
  perform public._canvas_enqueue_term(p_assignment, false);
  return a;
end $$;

-- Hourly: freeze at term end (once; a manual unfreeze is never undone), then refresh the current term.
create or replace function public.canvas_resync() returns integer
language plpgsql security definer set search_path = '' as $$
declare a record; v_n integer := 0;
begin
  for a in select id from public.canvas_assignments where due_at <= now() and frozen_at is null and freeze_reason is null loop
    perform public._freeze_curve(a.id, 'term end');
  end loop;
  for a in select id from public.canvas_assignments ca where ca.term_id = public.term_for(ca.school_id) loop
    perform public._canvas_enqueue_term(a.id, false);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ---------- overrides ----------

create or replace function public.set_canvas_override(p_assignment uuid, p_person uuid, p_kind text, p_score numeric, p_reason text)
returns public.canvas_overrides
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; a public.canvas_assignments; v_row public.canvas_overrides;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into a from public.canvas_assignments where id = p_assignment and school_id = v_t.school_id;
  if not found then raise exception 'assignment_not_found'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  if p_kind not in ('excused', 'fixed') then raise exception 'bad_kind'; end if;
  if p_kind = 'fixed' and (p_score is null or p_score < 0 or p_score > a.points_possible) then raise exception 'score_out_of_range'; end if;
  if not exists (select 1 from public.people where id = p_person and school_id = v_t.school_id and role = 'student') then
    raise exception 'person_not_found';
  end if;
  insert into public.canvas_overrides (assignment_id, person_id, school_id, kind, score, reason, set_by)
  values (a.id, p_person, a.school_id, p_kind, case when p_kind = 'fixed' then p_score end, trim(p_reason), v_t.id)
  on conflict (assignment_id, person_id) do update
    set kind = excluded.kind, score = excluded.score, reason = excluded.reason, set_by = excluded.set_by, set_at = now()
  returning * into v_row;
  perform public._canvas_recompute(p_person, a.id);
  return v_row;
end $$;

create or replace function public.clear_canvas_override(p_assignment uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  delete from public.canvas_overrides where assignment_id = p_assignment and person_id = p_person
     and school_id = public.current_school_id();
  perform public._canvas_recompute(p_person, p_assignment);
end $$;

-- ---------- batches ----------

-- Compare what Canvas holds with what Gatsby would send. Service role only: the server checks is_teacher() with
-- the user's own client, then passes that teacher's id and the Canvas data it fetched itself. The server passes the assignment's current
-- submissions as [{canvas_user_id, score, excused}]. Same batch id again returns the stored preview.
drop function if exists public.preview_canvas_batch(uuid, uuid, jsonb);
create or replace function public.preview_canvas_batch(p_teacher uuid, p_batch uuid, p_assignment uuid, p_canvas jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; a public.canvas_assignments; tm public.terms; st record; b public.canvas_push_batches;
  r record; sc record; pu public.canvas_pushes; ov public.canvas_overrides; cv jsonb;
  v_items jsonb := '{}'; v_before jsonb := '{}'; v_counts jsonb; v_unl jsonb;
  v_score numeric; v_ex boolean; v_cs numeric; v_cx boolean; v_grp text; v_pt numeric; v_drop boolean;
  v_g text;
begin
  select * into v_t from public.people where id = p_teacher and role = 'teacher' and status = 'active';
  if not found then raise exception 'not_a_teacher'; end if;
  select * into b from public.canvas_push_batches where id = p_batch;
  if found then
    if b.school_id <> v_t.school_id or b.assignment_id <> p_assignment then raise exception 'batch_id_in_use'; end if;
    return public._canvas_batch_view(p_batch);
  end if;
  select * into a from public.canvas_assignments where id = p_assignment and school_id = v_t.school_id;
  if not found then raise exception 'assignment_not_found'; end if;
  if a.status <> 'created' then raise exception 'assignment_not_created'; end if;
  select * into tm from public.terms where id = a.term_id;
  select * into st from public._curve_state(p_assignment);
  v_counts := '{"up":0,"down":0,"new":0,"drift":0,"unchanged":0,"unlinked":0,"left":0,"target_down":0}';

  for r in select * from public._curve_roster(p_assignment) loop
    select * into sc from public._curve_score(r.person_id, p_assignment);
    v_score := sc.score; v_ex := sc.excused; v_pt := sc.personal_target;
    select * into pu from public.canvas_pushes where assignment_id = p_assignment and person_id = r.person_id;
    cv := null;
    if r.linked and not r.left_course then
      select e into cv from jsonb_array_elements(p_canvas) e where (e ->> 'canvas_user_id')::bigint = r.canvas_user_id limit 1;
    end if;
    v_cs := (cv ->> 'score')::numeric; v_cx := coalesce((cv ->> 'excused')::boolean, false);
    v_drop := false;
    if not r.linked then
      if r.hours <= 0 and r.pending_hours <= 0 then continue; end if;
      v_grp := 'unlinked';
    elsif r.left_course or cv is null then
      v_grp := 'left';
    else
      v_before := v_before || jsonb_build_object(r.person_id::text,
        jsonb_build_object('cu', r.canvas_user_id, 'score', v_cs, 'excused', v_cx));
      if v_score is not distinct from v_cs and v_ex = v_cx then v_grp := 'unchanged';
      elsif v_cs is distinct from pu.last_sent_score or v_cx is distinct from coalesce(pu.last_sent_excused, false) then v_grp := 'drift';
      elsif v_cs is null then v_grp := 'new';
      elsif v_score is null or v_score < v_cs then
        v_grp := 'down';
        v_drop := pu.last_sent_hours is not null and r.hours >= pu.last_sent_hours;
      else v_grp := 'up';
      end if;
    end if;
    v_counts := jsonb_set(v_counts, array[v_grp], to_jsonb((v_counts ->> v_grp)::integer + 1));
    if v_drop then v_counts := jsonb_set(v_counts, '{target_down}', to_jsonb((v_counts ->> 'target_down')::integer + 1)); end if;
    v_items := v_items || jsonb_build_object(r.person_id::text, jsonb_build_object(
      'cu', r.canvas_user_id, 'grp', v_grp, 'include', v_grp in ('up', 'down', 'new'),
      'hours', r.hours, 'shift_hours', r.shift_hours, 'grant_hours', r.grant_hours, 'pending_hours', r.pending_hours,
      'score', v_score, 'excused', v_ex, 'canvas_score', v_cs, 'canvas_excused', v_cx,
      'last_sent_score', pu.last_sent_score, 'personal_target', case when v_pt <> st.target then v_pt end,
      'override', sc.override_kind, 'target_drop', v_drop));
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('canvas_user_id', e -> 'canvas_user_id', 'score', e -> 'score', 'excused', e -> 'excused')), '[]')
    into v_unl from jsonb_array_elements(p_canvas) e
   where not exists (select 1 from public.canvas_links cl where cl.school_id = a.school_id
                       and cl.canvas_user_id = (e ->> 'canvas_user_id')::bigint);

  insert into public.canvas_push_batches (id, school_id, assignment_id, created_by, target_hours, target_state, before, items, counts, unlinked)
  values (p_batch, a.school_id, a.id, v_t.id, st.target,
    jsonb_build_object('source', st.source, 'median', st.live_median, 'members', st.members, 'elapsed', round(st.elapsed, 3)),
    v_before, v_items, v_counts, v_unl);
  return public._canvas_batch_view(p_batch);
end $$;

create or replace function public._canvas_batch_view(p_batch uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', b.id, 'assignment_id', b.assignment_id, 'status', b.status, 'undo_of', b.undo_of,
    'target', b.target_hours, 'target_state', b.target_state, 'counts', b.counts, 'unlinked_canvas', b.unlinked,
    'created_at', b.created_at, 'confirmed_at', b.confirmed_at, 'send_after', b.send_after,
    'previous_target', (select pb.target_hours from public.canvas_push_batches pb
                         where pb.assignment_id = b.assignment_id and pb.status = 'done' and pb.confirmed_at < coalesce(b.confirmed_at, b.created_at)
                         order by pb.confirmed_at desc limit 1),
    'rows', coalesce((select jsonb_agg(i.value || jsonb_build_object('person_id', i.key)
                                        order by (i.value ->> 'grp'), (i.value ->> 'hours')::numeric desc) from jsonb_each(b.items) i), '[]'))
    from public.canvas_push_batches b where b.id = p_batch
$$;

-- Teacher confirms (service role only, see preview). Refuses a preview older than 10 minutes and any chosen student whose Canvas value moved.
drop function if exists public.confirm_canvas_batch(uuid, jsonb, uuid[]);
create or replace function public.confirm_canvas_batch(p_teacher uuid, p_batch uuid, p_current jsonb, p_persons uuid[] default null)
returns public.canvas_push_batches
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; b public.canvas_push_batches; a public.canvas_assignments;
  v_sel uuid[]; v_p uuid; it jsonb; cur jsonb; v_items jsonb;
begin
  select * into v_t from public.people where id = p_teacher and role = 'teacher' and status = 'active';
  if not found then raise exception 'not_a_teacher'; end if;
  select * into b from public.canvas_push_batches where id = p_batch and school_id = v_t.school_id for update;
  if not found then raise exception 'batch_not_found'; end if;
  if b.status in ('sending', 'done') then return b; end if;
  if b.status <> 'previewed' then raise exception 'batch_not_previewed'; end if;
  if now() - b.created_at > interval '10 minutes' then raise exception 'preview_stale'; end if;
  select * into a from public.canvas_assignments where id = b.assignment_id;
  if a.status <> 'created' then raise exception 'assignment_not_created'; end if;
  if exists (select 1 from public.canvas_push_batches x where x.assignment_id = b.assignment_id and x.status = 'sending') then
    raise exception 'batch_in_flight';
  end if;

  v_sel := coalesce(p_persons, (select array_agg(i.key::uuid) from jsonb_each(b.items) i
                                 where i.value ->> 'grp' in ('up', 'down', 'new')));
  if v_sel is null or cardinality(v_sel) = 0 then raise exception 'nothing_to_push'; end if;
  foreach v_p in array v_sel loop
    it := b.items -> v_p::text;
    if it is null or it ->> 'grp' not in ('up', 'down', 'new', 'drift') then raise exception 'not_pushable'; end if;
    select e into cur from jsonb_array_elements(p_current) e where (e ->> 'canvas_user_id')::bigint = (it ->> 'cu')::bigint limit 1;
    if cur is null or (cur ->> 'score')::numeric is distinct from (b.before -> v_p::text ->> 'score')::numeric
       or coalesce((cur ->> 'excused')::boolean, false) is distinct from (b.before -> v_p::text ->> 'excused')::boolean then
      raise exception 'canvas_changed';
    end if;
  end loop;

  foreach v_p in array v_sel loop
    it := b.items -> v_p::text;
    insert into public.canvas_pushes (school_id, assignment_id, person_id, hours, score, excused, status, batch_id, send_score, send_excused)
    values (b.school_id, b.assignment_id, v_p, (it ->> 'hours')::numeric, coalesce((it ->> 'score')::numeric, 0),
            (it ->> 'excused')::boolean, 'queued', b.id, (it ->> 'score')::numeric, (it ->> 'excused')::boolean)
    on conflict (assignment_id, person_id) do update
      set hours = excluded.hours, score = excluded.score, excused = excluded.excused, status = 'queued', batch_id = b.id,
          send_score = excluded.send_score, send_excused = excluded.send_excused, attempts = 0, error = null,
          queued_at = now(), updated_at = now();
  end loop;

  select jsonb_object_agg(i.key, jsonb_set(i.value, '{include}', to_jsonb(i.key::uuid = any (v_sel)))) into v_items
    from jsonb_each(b.items) i;
  update public.canvas_push_batches
     set status = 'sending', items = v_items, confirmed_at = clock_timestamp(), send_after = public._send_after(b.school_id),
         counts = counts || jsonb_build_object('pushed', cardinality(v_sel))
   where id = b.id returning * into b;
  return b;
end $$;

-- Put a finished batch's "before" snapshot back as a new batch (absolute values, blank stays blank).
create or replace function public.undo_canvas_batch(p_batch uuid, p_new uuid) returns public.canvas_push_batches
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; o public.canvas_push_batches; n public.canvas_push_batches;
  v_before jsonb := '{}'; v_items jsonb := '{}'; r record;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into n from public.canvas_push_batches where id = p_new;
  if found then
    if n.undo_of is distinct from p_batch or n.school_id <> v_t.school_id then raise exception 'batch_id_in_use'; end if;
    return n;
  end if;
  select * into o from public.canvas_push_batches where id = p_batch and school_id = v_t.school_id for update;
  if not found then raise exception 'batch_not_found'; end if;
  if o.status not in ('done', 'failed') then raise exception 'batch_not_undoable'; end if;
  if exists (select 1 from public.canvas_push_batches x where x.assignment_id = o.assignment_id and x.status = 'sending') then
    raise exception 'batch_in_flight';
  end if;
  -- A later batch that touched the same student blocks the undo; an undo batch only puts values back, so it does not.
  if exists (select 1 from public.canvas_push_batches x
              where x.assignment_id = o.assignment_id and x.id <> o.id and x.status in ('sending', 'done', 'failed')
                and x.undo_of is null and x.confirmed_at > o.confirmed_at
                and exists (select 1 from jsonb_each(x.items) xi join jsonb_each(o.items) oi on oi.key = xi.key
                             where (xi.value ->> 'include')::boolean and (oi.value ->> 'include')::boolean)) then
    raise exception 'batch_superseded';
  end if;
  for r in select i.key, i.value from jsonb_each(o.items) i where (i.value ->> 'include')::boolean loop
    v_before := v_before || jsonb_build_object(r.key, jsonb_build_object('cu', r.value -> 'cu',
      'score', r.value -> 'score', 'excused', r.value -> 'excused'));
    v_items := v_items || jsonb_build_object(r.key, jsonb_build_object('cu', r.value -> 'cu', 'grp', 'undo', 'include', true,
      'hours', r.value -> 'hours', 'score', o.before -> r.key -> 'score', 'excused', o.before -> r.key -> 'excused'));
  end loop;
  insert into public.canvas_push_batches (id, school_id, assignment_id, created_by, undo_of, target_hours, target_state,
    status, before, items, counts, confirmed_at, send_after)
  values (p_new, o.school_id, o.assignment_id, v_t.id, o.id, o.target_hours, o.target_state, 'sending', v_before, v_items,
    jsonb_build_object('pushed', (select count(*) from jsonb_object_keys(v_items))), clock_timestamp(), public._send_after(o.school_id))
  returning * into n;
  insert into public.canvas_pushes (school_id, assignment_id, person_id, hours, score, excused, status, batch_id, send_score, send_excused)
  select n.school_id, n.assignment_id, i.key::uuid, (i.value ->> 'hours')::numeric, coalesce((i.value ->> 'score')::numeric, 0),
         (i.value ->> 'excused')::boolean, 'queued', n.id, (i.value ->> 'score')::numeric, (i.value ->> 'excused')::boolean
    from jsonb_each(v_items) i
  on conflict (assignment_id, person_id) do update
    set score = excluded.score, excused = excluded.excused, status = 'queued', batch_id = n.id,
        send_score = excluded.send_score, send_excused = excluded.send_excused, attempts = 0, error = null,
        queued_at = now(), updated_at = now();
  return n;
end $$;

-- ---------- worker (service role only) ----------

create or replace function public.note_canvas_progress(p_batch uuid, p_progress text) returns void
language sql security definer set search_path = '' as $$
  update public.canvas_push_batches set canvas_progress_id = p_progress where id = p_batch and status = 'sending'
$$;

-- Only pushes of a confirmed (sending) batch whose send time has come, inside 7 a.m. to 9 p.m. A push stuck in
-- sending for 15 minutes is handed out again; values are absolute so replays are safe. Blank is score null.
drop function if exists public.claim_canvas_pushes(integer);
create function public.claim_canvas_pushes(p_limit integer default 50)
returns table (push_id uuid, batch_id uuid, canvas_course_id bigint, canvas_assignment_id bigint, canvas_user_id bigint,
               score numeric, excused boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query
  with c as (
    select pu.id from public.canvas_pushes pu
      join public.canvas_push_batches b on b.id = pu.batch_id and b.status = 'sending' and b.send_after <= now()
      join public.canvas_assignments ca on ca.id = pu.assignment_id
      join public.canvas_links cl on cl.person_id = pu.person_id and cl.school_id = ca.school_id and cl.left_at is null
     where ca.status = 'created' and ca.canvas_assignment_id is not null and public._in_send_window(b.school_id)
       and public.school_setting(ca.school_id, 'feature.canvas_sync') = 'true'::jsonb
       and (pu.status = 'queued' or (pu.status = 'sending' and pu.updated_at < now() - interval '15 minutes'))
     order by pu.queued_at
     limit p_limit
       for update of pu skip locked)
  update public.canvas_pushes pu set status = 'sending', attempts = pu.attempts + 1, updated_at = now()
    from c, public.canvas_assignments ca, public.canvas_links cl
   where pu.id = c.id and ca.id = pu.assignment_id and cl.person_id = pu.person_id
  returning pu.id, pu.batch_id, ca.canvas_course_id, ca.canvas_assignment_id, cl.canvas_user_id, pu.send_score, pu.send_excused;
end $$;

-- p_results: [{push_id, score, excused, error}] with what Canvas holds after a re-read. A push is sent only
-- when Canvas holds what the batch asked for; anything else is failed. Missing results fail.
create or replace function public.finish_canvas_batch(p_batch uuid, p_results jsonb) returns public.canvas_push_batches
language plpgsql security definer set search_path = '' as $$
declare b public.canvas_push_batches; pu record; res jsonb; v_ok boolean; v_failed integer; v_sent integer; o public.canvas_push_batches;
begin
  select * into b from public.canvas_push_batches where id = p_batch for update;
  if not found then raise exception 'batch_not_found'; end if;
  if b.status <> 'sending' then return b; end if;
  for pu in select * from public.canvas_pushes where batch_id = b.id and status in ('queued', 'sending', 'failed') loop
    select e into res from jsonb_array_elements(p_results) e where (e ->> 'push_id')::uuid = pu.id limit 1;
    v_ok := res is not null and nullif(res ->> 'error', '') is null
      and (res ->> 'score')::numeric is not distinct from pu.send_score
      and coalesce((res ->> 'excused')::boolean, false) = pu.send_excused;
    if v_ok then
      update public.canvas_pushes
         set status = 'sent', error = null, last_sent_score = pu.send_score, last_sent_excused = pu.send_excused,
             last_sent_at = now(), updated_at = now(),
             last_sent_hours = coalesce((b.items -> pu.person_id::text ->> 'hours')::numeric, pu.hours) where id = pu.id;
    else
      update public.canvas_pushes
         set status = 'failed', error = coalesce(nullif(res ->> 'error', ''), case when res is null then 'no_result' else 'canvas_mismatch' end),
             updated_at = now() where id = pu.id;
    end if;
  end loop;
  select count(*) filter (where status = 'failed'), count(*) filter (where status = 'sent') into v_failed, v_sent
    from public.canvas_pushes where batch_id = b.id;
  update public.canvas_push_batches
     set status = case when v_failed > 0 then 'failed' else 'done' end, finished_at = now(),
         counts = counts || jsonb_build_object('sent', v_sent, 'failed', v_failed)
   where id = b.id returning * into b;
  if b.undo_of is not null and b.status = 'done' then
    update public.canvas_push_batches set status = 'undone', undone_at = now() where id = b.undo_of returning * into o;
    if o.undo_of is not null then update public.canvas_push_batches set status = 'done', undone_at = null where id = o.undo_of; end if;
  end if;
  for pu in select person_id from public.canvas_pushes where batch_id = b.id and status = 'sent' loop
    perform public._canvas_recompute(pu.person_id, b.assignment_id);
  end loop;
  return b;
end $$;

-- ---------- links and assignments ----------

drop function if exists public.link_canvas_user(uuid, bigint, text);
create or replace function public.link_canvas_user(p_person_id uuid, p_canvas_user_id bigint, p_method text,
  p_enrolled_at timestamptz default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; a record;
begin
  select * into v_p from public.people where id = p_person_id and role = 'student';
  if not found then raise exception 'person_not_found'; end if;
  insert into public.canvas_links (person_id, school_id, canvas_user_id, matched_by, enrolled_at)
  values (v_p.id, v_p.school_id, p_canvas_user_id, p_method, p_enrolled_at)
  on conflict (person_id) do update
    set canvas_user_id = excluded.canvas_user_id, matched_by = excluded.matched_by, matched_at = now(),
        enrolled_at = coalesce(excluded.enrolled_at, public.canvas_links.enrolled_at), left_at = null;
  for a in select id from public.canvas_assignments ca
            where ca.school_id = v_p.school_id and ca.term_id = public.term_for(ca.school_id) loop
    perform public._canvas_recompute(v_p.id, a.id);
  end loop;
end $$;

-- The worker saw the student's Canvas enrollment disappear (or come back).
create or replace function public.set_canvas_left(p_person_id uuid, p_left boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare a record; v_s uuid;
begin
  update public.canvas_links set left_at = case when p_left then now() end where person_id = p_person_id returning school_id into v_s;
  if not found then raise exception 'link_not_found'; end if;
  for a in select id from public.canvas_assignments where school_id = v_s loop
    perform public._canvas_recompute(p_person_id, a.id);
  end loop;
end $$;

drop function if exists public.plan_canvas_assignment(uuid, bigint, text);
create or replace function public.plan_canvas_assignment(p_term_id uuid, p_course_id bigint, p_name text,
  p_group_id bigint default null, p_due_at timestamptz default null)
returns public.canvas_assignments
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_goal numeric; v_row public.canvas_assignments; tm public.terms; v_tz text;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into tm from public.terms where id = p_term_id and school_id = v_t.school_id;
  if not found then raise exception 'term_not_found'; end if;
  if exists (select 1 from public.canvas_assignments where school_id = v_t.school_id and term_id = p_term_id) then
    raise exception 'assignment_exists';
  end if;
  select hours_goal, timezone into v_goal, v_tz from public.schools where id = v_t.school_id;
  insert into public.canvas_assignments (school_id, term_id, canvas_course_id, name, hours_goal, created_by, canvas_group_id, due_at)
  values (v_t.school_id, p_term_id, p_course_id, p_name, v_goal, v_t.id, p_group_id,
          coalesce(p_due_at, ((tm.ends_on::timestamp + time '23:59') at time zone v_tz)))
  returning * into v_row;
  perform public._canvas_enqueue_term(v_row.id, false);
  return v_row;
end $$;

drop function if exists public.mark_canvas_assignment_created(uuid, bigint);
create or replace function public.mark_canvas_assignment_created(p_id uuid, p_canvas_assignment_id bigint,
  p_group_id bigint default null)
returns public.canvas_assignments
language plpgsql security definer set search_path = '' as $$
declare v_row public.canvas_assignments;
begin
  update public.canvas_assignments set status = 'created', canvas_assignment_id = p_canvas_assignment_id,
         canvas_group_id = coalesce(p_group_id, canvas_group_id)
   where id = p_id returning * into v_row;
  if not found then raise exception 'assignment_not_found'; end if;
  perform public._canvas_enqueue_term(v_row.id, false);
  return v_row;
end $$;

drop function if exists public.finish_canvas_push(uuid, boolean, text, numeric);

-- ---------- grants ----------

revoke all on function public.curve_points(numeric, numeric, numeric), public._weekdays(date, date),
  public._in_send_window(uuid), public._send_after(uuid), public._curve_roster(uuid, uuid), public._curve_state(uuid),
  public._curve_personal_target(numeric, boolean, date, date, date), public._curve_score(uuid, uuid),
  public.curve_state(uuid), public.curve_target(uuid), public.curve_score(uuid, uuid),
  public._canvas_recompute(uuid, uuid, boolean), public._freeze_curve(uuid, text), public.freeze_curve(uuid, text),
  public.unfreeze_curve(uuid, text), public.canvas_resync(), public.set_canvas_override(uuid, uuid, text, numeric, text),
  public.clear_canvas_override(uuid, uuid), public.preview_canvas_batch(uuid, uuid, uuid, jsonb), public._canvas_batch_view(uuid),
  public.confirm_canvas_batch(uuid, uuid, jsonb, uuid[]), public.undo_canvas_batch(uuid, uuid),
  public.note_canvas_progress(uuid, text), public.claim_canvas_pushes(integer), public.finish_canvas_batch(uuid, jsonb),
  public.link_canvas_user(uuid, bigint, text, timestamptz), public.set_canvas_left(uuid, boolean),
  public.plan_canvas_assignment(uuid, bigint, text, bigint, timestamptz),
  public.mark_canvas_assignment_created(uuid, bigint, bigint)
  from public, anon, authenticated;
grant execute on function public.curve_points(numeric, numeric, numeric), public.curve_state(uuid), public.curve_target(uuid),
  public.curve_score(uuid, uuid), public.freeze_curve(uuid, text), public.unfreeze_curve(uuid, text),
  public.set_canvas_override(uuid, uuid, text, numeric, text), public.clear_canvas_override(uuid, uuid),
  public.undo_canvas_batch(uuid, uuid), public.plan_canvas_assignment(uuid, bigint, text, bigint, timestamptz)
  to authenticated;
grant execute on function public.preview_canvas_batch(uuid, uuid, uuid, jsonb), public.confirm_canvas_batch(uuid, uuid, jsonb, uuid[]),
  public.claim_canvas_pushes(integer), public.finish_canvas_batch(uuid, jsonb),
  public.note_canvas_progress(uuid, text), public.link_canvas_user(uuid, bigint, text, timestamptz),
  public.set_canvas_left(uuid, boolean), public.mark_canvas_assignment_created(uuid, bigint, bigint) to service_role;
