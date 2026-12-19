-- Run lane (onb3 ask D), second half: an assignment texts the person ("Daniel asked you to take X. Reply Yes, No or Maybe."),
-- a texted Yes, No or Maybe answers it through the same rules as the app, and two reminders follow, one hour before
-- and at the start. Everything rides the existing outbox, so opt-in, the confirmed phone, quiet hours, the 6 second
-- undo window and the texts switch all still apply. Additive only.

-- ---------- outbox: a link to the assignment, and three new kinds ----------

alter table public.outbound_messages add column if not exists assignment_id uuid references public.shift_assignments (id) on delete set null;

do $$
declare d text; v text[];
begin
  select pg_get_constraintdef(oid) into d from pg_constraint
   where conrelid = 'public.outbound_messages'::regclass and conname = 'outbound_messages_kind_check';
  select array_agg(distinct x) into v from unnest(array_cat(
    coalesce((select array_agg(m[1]) from regexp_matches(coalesce(d, ''), '''([a-z_0-9]+)''::text', 'g') m), '{}'),
    array['assigned', 'assign_remind', 'assign_start'])) x;
  alter table public.outbound_messages drop constraint if exists outbound_messages_kind_check;
  execute 'alter table public.outbound_messages add constraint outbound_messages_kind_check check (kind = any (array['
    || (select string_agg(quote_literal(x), ', ' order by x) from unnest(v) x) || ']))';
end $$;

create unique index if not exists outbound_one_assign on public.outbound_messages (assignment_id, kind)
  where assignment_id is not null and kind in ('assigned', 'assign_remind', 'assign_start') and status <> 'canceled';

-- ---------- bodies ----------

-- A title, place or name goes into a text with no dot, slash or colon, so it can never look like a link to the body rule.
create or replace function public._sms_plain(p_text text, p_max integer) returns text
language sql immutable set search_path = '' as $$
  select btrim(public._sms_clean(translate(coalesce(p_text, ''), './:', ' - '), p_max))
$$;

create or replace function public._assignment_body(p_kind text, p_assignment uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare r record; t text; pl text; v_time text; v_day text; v_in text; v_by text;
begin
  select a.answer, ev.title, coalesce(s.location, ev.location) as place, s.starts_at, sc.timezone, ab.full_name as by_name
    into r
    from public.shift_assignments a
    join public.shifts s on s.id = a.shift_id
    join public.events ev on ev.id = s.event_id
    join public.schools sc on sc.id = s.school_id
    left join public.people ab on ab.id = a.assigned_by
   where a.id = p_assignment;
  if not found then return null; end if;
  t := coalesce(nullif(public._sms_plain(r.title, 40), ''), 'your shift');
  pl := nullif(public._sms_plain(r.place, 25), '');
  v_in := coalesce(' in ' || pl, '');
  v_time := to_char(r.starts_at at time zone r.timezone, 'FMHH12:MI AM');
  v_day := to_char(r.starts_at at time zone r.timezone, 'Dy Mon FMDD');
  v_by := coalesce(nullif(public._sms_plain(r.by_name, 24), ''), 'Your adviser');
  return case p_kind
    when 'assigned' then 'Gatsby: ' || v_by || ' asked you to take ' || t || ', ' || v_day || ' ' || v_time || '. Reply Yes, No or Maybe.'
    when 'assign_remind' then case when r.answer = 'yes'
      then 'Gatsby: ' || t || ' starts at ' || v_time || v_in || ' in one hour.'
      else 'Gatsby: ' || t || ' starts at ' || v_time || v_in || '. Can you make it? Reply Yes, No or Maybe.' end
    when 'assign_start' then 'Gatsby: ' || t || ' is starting now' || v_in || '.'
  end;
end $$;

-- ---------- queueing ----------

create or replace function public._enqueue_assignment_sms(p_assignment uuid, p_kind text, p_at timestamptz, p_expires timestamptz) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a public.shift_assignments; v_tz text; v_body text; v_n integer;
begin
  select * into a from public.shift_assignments where id = p_assignment;
  if not found then return false; end if;
  if not exists (select 1 from public.people p join public.person_sms s on s.person_id = p.id
                  where p.id = a.person_id and p.status = 'active' and s.sms_opt_in_at is not null and s.sms_opt_out_at is null) then
    return false;
  end if;
  v_body := public._assignment_body(p_kind, p_assignment);
  if v_body is null then return false; end if;
  select timezone into v_tz from public.schools where id = a.school_id;
  insert into public.outbound_messages (school_id, person_id, kind, shift_id, assignment_id, body, send_after, expires_at, created_by)
  values (a.school_id, a.person_id, p_kind, a.shift_id, a.id, v_body,
          public._next_send_at(coalesce(p_at, now() + interval '6 seconds'), v_tz), p_expires, a.assigned_by)
  on conflict (assignment_id, kind) where assignment_id is not null and kind in ('assigned', 'assign_remind', 'assign_start') and status <> 'canceled' do nothing;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

-- Being asked sends the text; a failure to queue it never blocks the assignment itself.
create or replace function public._assignment_asked() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_end timestamptz;
begin
  if new.answer <> 'pending' then return new; end if;
  select ends_at into v_end from public.shifts where id = new.shift_id;
  begin
    perform public._enqueue_assignment_sms(new.id, 'assigned', null, v_end);
  exception when others then
    raise warning 'assignment text not queued: %', sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists shift_assignments_asked on public.shift_assignments;
create trigger shift_assignments_asked after insert on public.shift_assignments
  for each row execute function public._assignment_asked();

-- Taking someone off, or a No, pulls back whatever has not gone out yet.
create or replace function public._assignment_unsend() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' or new.answer = 'no' then
    update public.outbound_messages set status = 'canceled', error = case when tg_op = 'DELETE' then 'unassigned' else 'said_no' end
     where assignment_id = coalesce(new.id, old.id) and status in ('queued', 'held') and kind in ('assigned', 'assign_remind', 'assign_start');
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists shift_assignments_unsend on public.shift_assignments;
create trigger shift_assignments_unsend before delete or update of answer on public.shift_assignments
  for each row execute function public._assignment_unsend();

-- ---------- reminders: one hour before, and at the start ----------

create or replace function public.enqueue_assignment_reminders(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; v_n integer := 0;
begin
  -- One hour before (still asking those who have not said Yes), from the moment it is due until 15 minutes out.
  for r in
    select a.id, s.starts_at
      from public.shift_assignments a
      join public.shifts s on s.id = a.shift_id and s.cancelled_at is null
      join public.events ev on ev.id = s.event_id and ev.archived_at is null
     where a.answer in ('pending', 'maybe', 'yes')
       and s.starts_at > p_now + interval '15 minutes' and s.starts_at <= p_now + interval '1 hour'
       and a.created_at <= s.starts_at - interval '1 hour'
  loop
    if public._enqueue_assignment_sms(r.id, 'assign_remind', greatest(p_now, r.starts_at - interval '1 hour'), r.starts_at) then v_n := v_n + 1; end if;
  end loop;
  -- At the start, for people who said Yes or Maybe.
  for r in
    select a.id, s.starts_at
      from public.shift_assignments a
      join public.shifts s on s.id = a.shift_id and s.cancelled_at is null
      join public.events ev on ev.id = s.event_id and ev.archived_at is null
     where a.answer in ('maybe', 'yes')
       and s.starts_at > p_now - interval '10 minutes' and s.starts_at <= p_now + interval '2 minutes'
       and a.created_at <= s.starts_at - interval '5 minutes'
       and not exists (select 1 from public.sessions se where se.shift_id = s.id and se.person_id = a.person_id)
  loop
    if public._enqueue_assignment_sms(r.id, 'assign_start', greatest(p_now, r.starts_at), r.starts_at + interval '30 minutes') then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end $$;

-- The usual 30 minute reminder would be a third text for someone who is already on this shift through an assignment.
create or replace function public.enqueue_reminders(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; v_n integer := 0;
begin
  for r in
    select g.id as signup_id, g.person_id, s.id as shift_id, s.starts_at, s.ends_at,
           ev.title, ev.location, sc.timezone
      from public.signups g
      join public.shifts s on s.id = g.shift_id
      join public.events ev on ev.id = s.event_id and ev.archived_at is null
      join public.schools sc on sc.id = s.school_id
     where g.state = 'active' and g.slot = 'confirmed'
       and s.starts_at > p_now + interval '1 minute' and s.starts_at <= p_now + interval '35 minutes'
       and g.created_at <= s.starts_at - interval '30 minutes'
       and not exists (select 1 from public.sessions se where se.signup_id = g.id)
       and not exists (select 1 from public.shift_assignments a where a.shift_id = s.id and a.person_id = g.person_id)
  loop
    if public._enqueue_sms(r.person_id, 'reminder', r.shift_id, r.signup_id,
         public._sms_body('reminder', r.title, r.starts_at, r.ends_at, r.timezone, r.location), r.starts_at,
         null, greatest(p_now, r.starts_at - interval '30 minutes')) then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

-- ---------- a texted answer ----------

-- Called by the reply route (service role) with the message the person answered, the number it came from and Yes, No or Maybe.
-- Returns the text to send back. The number must be the one on file for the person the message was sent to.
create or replace function public.assignment_text_answer(p_message_id uuid, p_from text, p_answer text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.outbound_messages; sp public.person_sms; r jsonb; v_err text; v_title text; v_when text;
begin
  select * into m from public.outbound_messages where id = p_message_id and assignment_id is not null and kind in ('assigned', 'assign_remind', 'assign_start');
  if not found then return jsonb_build_object('ok', false, 'reply', null); end if;
  select * into sp from public.person_sms where person_id = m.person_id;
  if not found or right(regexp_replace(coalesce(p_from, ''), '\D', '', 'g'), 10) <> right(regexp_replace(sp.phone, '\D', '', 'g'), 10) then
    return jsonb_build_object('ok', false, 'reply', null);
  end if;
  select coalesce(nullif(public._sms_plain(ev.title, 40), ''), 'your shift'),
         to_char(s.starts_at at time zone sc.timezone, 'Dy Mon FMDD') || ' ' || to_char(s.starts_at at time zone sc.timezone, 'FMHH12:MI AM')
    into v_title, v_when
    from public.shifts s join public.events ev on ev.id = s.event_id join public.schools sc on sc.id = s.school_id where s.id = m.shift_id;
  begin
    r := public._answer_assignment(m.person_id, m.assignment_id, p_answer, 'text');
  exception when others then
    v_err := sqlerrm;
  end;
  if v_err is not null then
    return jsonb_build_object('ok', false, 'reply', 'Gatsby: ' || case v_err
      when 'overlap' then 'you already have a shift then, so I could not add ' || v_title || '.'
      when 'shift_started' then v_title || ' is already over or started. Ask your adviser.'
      when 'shift_cancelled' then v_title || ' was cancelled.'
      else 'that did not work. Open Gatsby to answer for ' || v_title || '.' end);
  end if;
  return jsonb_build_object('ok', true, 'answer', r ->> 'answer', 'reply', 'Gatsby: ' || case
    when r ->> 'answer' = 'yes' and r ->> 'slot' = 'waitlist' then v_title || ' is full, you are on the waitlist.'
    when r ->> 'answer' = 'yes' then 'you are in for ' || v_title || ', ' || v_when || '.'
    when r ->> 'answer' = 'maybe' then 'marked Maybe for ' || v_title || '. Reply Yes or No when you know.'
    else 'marked No for ' || v_title || '. Thanks for telling us.' end);
end $$;

revoke all on function public._sms_plain(text, integer), public._assignment_body(text, uuid),
  public._enqueue_assignment_sms(uuid, text, timestamptz, timestamptz), public._assignment_asked(), public._assignment_unsend(),
  public.enqueue_assignment_reminders(timestamptz), public.enqueue_reminders(timestamptz),
  public.assignment_text_answer(uuid, text, text) from public, anon, authenticated;
grant execute on function public.assignment_text_answer(uuid, text, text) to service_role;

do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('enqueue-assignment-reminders', '*/5 * * * *', 'select public.enqueue_assignment_reminders()');
  end if;
end $$;
