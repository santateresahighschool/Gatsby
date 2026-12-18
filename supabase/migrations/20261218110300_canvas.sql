-- Canvas grade sync state. Gatsby never calls Canvas from the database: it keeps the
-- plan, the student links and one absolute-score push per student for a worker to send.

create table public.canvas_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  term_id uuid not null,
  canvas_course_id bigint not null,
  canvas_assignment_id bigint,
  name text not null check (length(trim(name)) > 0),
  points_possible numeric(6,2) not null default 20 check (points_possible > 0),
  hours_goal numeric(6,2) not null check (hours_goal > 0),
  status text not null default 'planned' check (status in ('planned', 'created')),
  created_by uuid references public.people (id),
  created_at timestamptz not null default now(),
  foreign key (term_id, school_id) references public.terms (id, school_id),
  unique (school_id, term_id),
  constraint canvas_created_has_id check ((status = 'created') = (canvas_assignment_id is not null))
);

create table public.canvas_links (
  person_id uuid primary key,
  school_id uuid not null,
  canvas_user_id bigint not null,
  matched_by text not null check (matched_by in ('email', 'sis_id', 'manual')),
  matched_at timestamptz not null default now(),
  foreign key (person_id, school_id) references public.people (id, school_id) on delete cascade,
  unique (school_id, canvas_user_id)
);

create table public.canvas_pushes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  assignment_id uuid not null references public.canvas_assignments (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  hours numeric(8,2) not null,
  score numeric(6,2) not null,
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed', 'canceled')),
  last_sent_score numeric(6,2),
  last_sent_at timestamptz,
  attempts integer not null default 0,
  error text,
  queued_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id, person_id)
);
create index canvas_pushes_queue on public.canvas_pushes (queued_at) where status = 'queued';

alter table public.canvas_assignments enable row level security;
alter table public.canvas_links enable row level security;
alter table public.canvas_pushes enable row level security;
grant select on public.canvas_assignments, public.canvas_links, public.canvas_pushes to authenticated;
create policy canvas_assignments_read on public.canvas_assignments for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());
create policy canvas_links_read on public.canvas_links for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());
create policy canvas_pushes_read on public.canvas_pushes for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());

-- Full points at the goal, linear below it, never above the maximum.
create function public.canvas_points(p_hours numeric, p_goal numeric, p_points numeric default 20)
returns numeric
language sql immutable set search_path = '' as $$
  select round(least(p_points, greatest(p_hours, 0) / p_goal * p_points), 2)
$$;

-- Recompute one student's score for one assignment from that assignment's term only.
create function public._canvas_recompute(p_person uuid, p_assignment uuid, p_zeros boolean default false)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.canvas_assignments; p public.people; pu public.canvas_pushes;
  v_hours numeric; v_score numeric;
begin
  select * into a from public.canvas_assignments where id = p_assignment;
  if not found then return; end if;
  select * into p from public.people where id = p_person;
  if not found or p.role <> 'student' or p.status <> 'active' or p.school_id <> a.school_id then
    update public.canvas_pushes set status = 'canceled', updated_at = now()
     where assignment_id = a.id and person_id = p_person and status in ('queued', 'sending');
    return;
  end if;

  select coalesce(sum(hours), 0) into v_hours from public.hours_entries
   where person_id = p_person and term_id = a.term_id and voided_at is null and effective_at <= now();
  v_score := public.canvas_points(v_hours, a.hours_goal, a.points_possible);

  select * into pu from public.canvas_pushes where assignment_id = a.id and person_id = p_person for update;
  if not found then
    if v_score = 0 and not p_zeros then return; end if;
    insert into public.canvas_pushes (school_id, assignment_id, person_id, hours, score)
    values (a.school_id, a.id, p_person, v_hours, v_score);
  elsif pu.status = 'sending' then
    update public.canvas_pushes set hours = v_hours, score = v_score, updated_at = now() where id = pu.id;
  elsif pu.last_sent_score is not null and pu.last_sent_score = v_score then
    update public.canvas_pushes set hours = v_hours, score = v_score, status = 'sent', error = null,
           updated_at = now() where id = pu.id;
  elsif pu.last_sent_score is null and v_score = 0 and not p_zeros then
    update public.canvas_pushes set hours = v_hours, score = v_score,
           status = case when status = 'queued' then 'canceled' else status end, updated_at = now()
     where id = pu.id;
  else
    update public.canvas_pushes set hours = v_hours, score = v_score, status = 'queued', error = null,
           attempts = case when status = 'queued' then attempts else 0 end,
           queued_at = case when status = 'queued' then queued_at else now() end, updated_at = now()
     where id = pu.id;
  end if;
end $$;

create function public._canvas_enqueue_term(p_assignment uuid, p_zeros boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.canvas_assignments; r record;
begin
  select * into a from public.canvas_assignments where id = p_assignment;
  if not found then return; end if;
  for r in select id from public.people where school_id = a.school_id and role = 'student' loop
    perform public._canvas_recompute(r.id, a.id, p_zeros);
  end loop;
end $$;

-- Ledger changes in the current term refresh that student's push.
create function public.hours_entries_canvas() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_a uuid;
begin
  if new.term_id is distinct from public.term_for(new.school_id) then return null; end if;
  select id into v_a from public.canvas_assignments where school_id = new.school_id and term_id = new.term_id;
  if v_a is not null then perform public._canvas_recompute(new.person_id, v_a); end if;
  return null;
end $$;
create trigger hours_entries_canvas after insert or update on public.hours_entries
  for each row execute function public.hours_entries_canvas();

-- Hourly catch-up for future-dated entries, role changes and failed pushes.
create function public.canvas_resync() returns integer
language plpgsql security definer set search_path = '' as $$
declare a record; v_n integer := 0;
begin
  for a in select id from public.canvas_assignments ca where ca.term_id = public.term_for(ca.school_id) loop
    perform public._canvas_enqueue_term(a.id, false);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

create function public.plan_canvas_assignment(p_term_id uuid, p_course_id bigint, p_name text)
returns public.canvas_assignments
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_goal numeric; v_row public.canvas_assignments;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.terms where id = p_term_id and school_id = v_t.school_id) then
    raise exception 'term_not_found';
  end if;
  if exists (select 1 from public.canvas_assignments where school_id = v_t.school_id and term_id = p_term_id) then
    raise exception 'assignment_exists';
  end if;
  select hours_goal into v_goal from public.schools where id = v_t.school_id;
  insert into public.canvas_assignments (school_id, term_id, canvas_course_id, name, hours_goal, created_by)
  values (v_t.school_id, p_term_id, p_course_id, p_name, v_goal, v_t.id)
  returning * into v_row;
  perform public._canvas_enqueue_term(v_row.id, false);
  return v_row;
end $$;

-- ---------- worker (service role only) ----------

create function public.mark_canvas_assignment_created(p_id uuid, p_canvas_assignment_id bigint)
returns public.canvas_assignments
language plpgsql security definer set search_path = '' as $$
declare v_row public.canvas_assignments;
begin
  update public.canvas_assignments set status = 'created', canvas_assignment_id = p_canvas_assignment_id
   where id = p_id returning * into v_row;
  if not found then raise exception 'assignment_not_found'; end if;
  perform public._canvas_enqueue_term(v_row.id, false);
  return v_row;
end $$;

create function public.link_canvas_user(p_person_id uuid, p_canvas_user_id bigint, p_method text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; a record;
begin
  select * into v_p from public.people where id = p_person_id and role = 'student';
  if not found then raise exception 'person_not_found'; end if;
  insert into public.canvas_links (person_id, school_id, canvas_user_id, matched_by)
  values (v_p.id, v_p.school_id, p_canvas_user_id, p_method)
  on conflict (person_id) do update
    set canvas_user_id = excluded.canvas_user_id, matched_by = excluded.matched_by, matched_at = now();
  for a in select id from public.canvas_assignments ca
            where ca.school_id = v_p.school_id and ca.term_id = public.term_for(ca.school_id) loop
    perform public._canvas_recompute(v_p.id, a.id);
  end loop;
end $$;

-- Only rows of a created assignment with a linked student leave the database. A push
-- stuck in sending for 15 minutes is handed out again; scores are absolute so replays are safe.
create function public.claim_canvas_pushes(p_limit integer default 50)
returns table (push_id uuid, canvas_course_id bigint, canvas_assignment_id bigint, canvas_user_id bigint, score numeric)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query
  with c as (
    select pu.id from public.canvas_pushes pu
      join public.canvas_assignments ca on ca.id = pu.assignment_id
      join public.canvas_links cl on cl.person_id = pu.person_id and cl.school_id = ca.school_id
     where ca.status = 'created' and ca.canvas_assignment_id is not null
       and (pu.status = 'queued' or (pu.status = 'sending' and pu.updated_at < now() - interval '15 minutes'))
     order by pu.queued_at
     limit p_limit
       for update of pu skip locked)
  update public.canvas_pushes pu set status = 'sending', attempts = pu.attempts + 1, updated_at = now()
    from c, public.canvas_assignments ca, public.canvas_links cl
   where pu.id = c.id and ca.id = pu.assignment_id and cl.person_id = pu.person_id
  returning pu.id, ca.canvas_course_id, ca.canvas_assignment_id, cl.canvas_user_id, pu.score;
end $$;

create function public.finish_canvas_push(p_id uuid, p_ok boolean, p_error text default null,
  p_pushed_score numeric default null) returns void
language sql security definer set search_path = '' as $$
  update public.canvas_pushes
     set last_sent_score = case when p_ok then coalesce(p_pushed_score, score) else last_sent_score end,
         last_sent_at = case when p_ok then now() else last_sent_at end,
         status = case when not p_ok then 'failed'
                       when status = 'canceled' then 'canceled'
                       when score = coalesce(p_pushed_score, score) then 'sent'
                       else 'queued' end,
         error = case when p_ok then null else p_error end,
         updated_at = now()
   where id = p_id and status in ('sending', 'canceled')
$$;

revoke all on function public.canvas_points(numeric, numeric, numeric),
  public._canvas_recompute(uuid, uuid, boolean), public._canvas_enqueue_term(uuid, boolean),
  public.hours_entries_canvas(), public.canvas_resync(), public.plan_canvas_assignment(uuid, bigint, text),
  public.mark_canvas_assignment_created(uuid, bigint), public.link_canvas_user(uuid, bigint, text),
  public.claim_canvas_pushes(integer), public.finish_canvas_push(uuid, boolean, text, numeric)
  from public, anon, authenticated;
grant execute on function public.mark_canvas_assignment_created(uuid, bigint),
  public.link_canvas_user(uuid, bigint, text), public.claim_canvas_pushes(integer),
  public.finish_canvas_push(uuid, boolean, text, numeric) to service_role;
grant execute on function public.plan_canvas_assignment(uuid, bigint, text) to authenticated;

select cron.schedule('canvas-resync', '10 * * * *', 'select public.canvas_resync()');
