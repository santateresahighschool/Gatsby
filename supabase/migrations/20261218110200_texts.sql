-- Texts: consent, a queue of outbound messages and the functions a sender service calls.
-- Provider-agnostic: nothing here knows how a message is delivered.

alter table public.people
  add column phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  add column sms_opt_in_at timestamptz,
  add column sms_opt_in_source text,
  add column sms_consent_version text,
  add column sms_opt_out_at timestamptz,
  add column sms_opt_out_source text check (sms_opt_out_source in ('stop_reply', 'app')),
  add column phone_confirmed_at timestamptz;
create index people_phone on public.people (phone) where phone is not null;

alter table public.schools
  add column reminder_hour smallint not null default 18 check (reminder_hour between 8 and 20),
  add column promotion_cutoff_minutes integer not null default 120 check (promotion_cutoff_minutes >= 0);

create table public.outbound_messages (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  person_id uuid not null references public.people (id),
  kind text not null check (kind in ('reminder', 'promoted', 'shift_changed', 'shift_note')),
  shift_id uuid references public.shifts (id),
  signup_id uuid references public.signups (id),
  body text not null check (length(body) between 1 and 160),
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed', 'canceled')),
  send_after timestamptz not null default now(),
  expires_at timestamptz,
  attempts integer not null default 0,
  provider_id text,
  error text,
  created_by uuid references public.people (id),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create unique index outbound_one_reminder on public.outbound_messages (signup_id)
  where kind = 'reminder' and status <> 'canceled';
create unique index outbound_one_queued_change on public.outbound_messages (signup_id)
  where kind = 'shift_changed' and status = 'queued';
create index outbound_queue on public.outbound_messages (send_after) where status = 'queued';
create index outbound_person on public.outbound_messages (person_id);

alter table public.outbound_messages enable row level security;
grant select on public.outbound_messages to authenticated;
create policy outbound_read on public.outbound_messages for select to authenticated
  using (person_id = public.current_person_id()
         or (public.is_teacher() and school_id = public.current_school_id()));

-- ---------- message text ----------

create function public._sms_clean(p_text text, p_max integer) returns text
language sql immutable set search_path = '' as $$
  select btrim(left(btrim(regexp_replace(coalesce(p_text, ''), '[^A-Za-z0-9 .,:;!?''"()/&@#%+*=_$-]', '', 'g')), p_max))
$$;

create function public._sms_body(p_kind text, p_title text, p_start timestamptz, p_end timestamptz,
  p_tz text, p_place text) returns text
language plpgsql stable set search_path = '' as $$
declare
  t text := coalesce(nullif(public._sms_clean(p_title, 40), ''), 'your shift');
  pl text := nullif(public._sms_clean(p_place, 25), '');
  v_time text := to_char(p_start at time zone p_tz, 'FMHH12:MI AM');
  v_day text := to_char(p_start at time zone p_tz, 'Dy Mon FMDD');
  v_in text := coalesce(' in ' || pl, '');
begin
  return case p_kind
    when 'reminder' then 'Reminder: you have ' || t || ' tomorrow at ' || v_time || v_in || '.'
    when 'promoted' then 'Good news, you are in for ' || t || ' on ' || v_day || ' at ' || v_time || v_in || '. A spot opened up.'
    when 'shift_changed' then 'Update: ' || t || ' is now ' || v_day || ' at ' || v_time || v_in || '.'
  end;
end $$;

-- ---------- queue ----------

create function public._enqueue_sms(p_person uuid, p_kind text, p_shift uuid, p_signup uuid, p_body text,
  p_expires timestamptz, p_by uuid default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_n integer;
begin
  select * into v_p from public.people where id = p_person;
  if not found or v_p.status <> 'active' or v_p.phone is null
     or v_p.sms_opt_in_at is null or v_p.sms_opt_out_at is not null then
    return false;
  end if;

  if p_kind = 'reminder' then
    insert into public.outbound_messages (school_id, person_id, kind, shift_id, signup_id, body, expires_at, created_by)
    values (v_p.school_id, p_person, p_kind, p_shift, p_signup, p_body, p_expires, p_by)
    on conflict (signup_id) where kind = 'reminder' and status <> 'canceled' do nothing;
  elsif p_kind = 'shift_changed' then
    insert into public.outbound_messages (school_id, person_id, kind, shift_id, signup_id, body, expires_at, created_by)
    values (v_p.school_id, p_person, p_kind, p_shift, p_signup, p_body, p_expires, p_by)
    on conflict (signup_id) where kind = 'shift_changed' and status = 'queued'
      do update set body = excluded.body, expires_at = excluded.expires_at;
  else
    insert into public.outbound_messages (school_id, person_id, kind, shift_id, signup_id, body, expires_at, created_by)
    values (v_p.school_id, p_person, p_kind, p_shift, p_signup, p_body, p_expires, p_by);
  end if;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

-- Someone moved off the waitlist.
create function public.signups_promoted_text() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.shifts; ev public.events; sc public.schools;
begin
  select * into s from public.shifts where id = new.shift_id;
  if s.starts_at <= now() then return null; end if;
  select * into ev from public.events where id = s.event_id;
  select * into sc from public.schools where id = s.school_id;
  perform public._enqueue_sms(new.person_id, 'promoted', s.id, new.id,
    public._sms_body('promoted', ev.title, s.starts_at, s.ends_at, sc.timezone, ev.location), s.starts_at);
  return null;
end $$;
create trigger signups_promoted_text after update of slot on public.signups
  for each row when (old.slot = 'waitlist' and new.slot = 'confirmed' and new.state = 'active')
  execute function public.signups_promoted_text();

-- Hourly: the evening before a shift, once per signup.
create function public.enqueue_reminders(p_now timestamptz default now()) returns integer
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
     where g.state = 'active' and g.slot = 'confirmed' and s.starts_at > p_now
       and (s.starts_at at time zone sc.timezone)::date = (p_now at time zone sc.timezone)::date + 1
       and extract(hour from p_now at time zone sc.timezone) between sc.reminder_hour and 20
  loop
    if public._enqueue_sms(r.person_id, 'reminder', r.shift_id, r.signup_id,
         public._sms_body('reminder', r.title, r.starts_at, r.ends_at, r.timezone, r.location), r.starts_at) then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

create function public._enqueue_shift_changed(p_shift_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.shifts; ev public.events; sc public.schools; g record;
begin
  select * into s from public.shifts where id = p_shift_id;
  if not found or s.starts_at <= now() then return; end if;
  select * into ev from public.events where id = s.event_id;
  select * into sc from public.schools where id = s.school_id;
  for g in select id, person_id from public.signups
            where shift_id = s.id and state = 'active' and slot = 'confirmed' loop
    perform public._enqueue_sms(g.person_id, 'shift_changed', s.id, g.id,
      public._sms_body('shift_changed', ev.title, s.starts_at, s.ends_at, sc.timezone, ev.location), s.starts_at);
  end loop;
end $$;

-- Teacher texts everyone confirmed on a shift.
create function public.message_shift(p_shift_id uuid, p_body text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; s public.shifts; g record; v_n integer := 0;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into s from public.shifts where id = p_shift_id and school_id = v_t.school_id;
  if not found then raise exception 'shift_not_found'; end if;
  if length(coalesce(p_body, '')) > 160 then raise exception 'message_too_long'; end if;
  if p_body is null or p_body !~ '^[A-Za-z0-9 .,:;!?''"()/&@#%+*=_$-]+$' then raise exception 'message_chars'; end if;
  if s.ends_at <= now() then raise exception 'shift_ended'; end if;
  for g in select id, person_id from public.signups
            where shift_id = s.id and state = 'active' and slot = 'confirmed' loop
    if public._enqueue_sms(g.person_id, 'shift_note', s.id, g.id, p_body, s.ends_at, v_t.id) then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

-- ---------- student consent ----------

create function public.set_sms_opt_in(p_phone text, p_source text default 'hours_tab',
  p_consent_version text default 'v1') returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s().-]', '', 'g');
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'bad_phone'; end if;
  update public.people
     set phone_confirmed_at = case when phone is distinct from v_phone then null else phone_confirmed_at end,
         phone = v_phone, sms_opt_in_at = now(), sms_opt_in_source = p_source,
         sms_consent_version = p_consent_version, sms_opt_out_at = null, sms_opt_out_source = null
   where id = v_p.id returning * into v_p;
  return v_p;
end $$;

create function public.sms_opt_out() returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.people;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' then raise exception 'not_a_student'; end if;
  update public.people set sms_opt_out_at = now(), sms_opt_out_source = 'app' where id = v_p.id;
  update public.outbound_messages set status = 'canceled', error = 'opted_out'
   where person_id = v_p.id and status = 'queued';
end $$;

-- ---------- sender service (service role only) ----------

-- A reply from a phone. A YES or START also proves the number is theirs.
create function public.sms_inbound(p_phone text, p_body text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_w text := upper(btrim(coalesce(p_body, '')));
begin
  if v_w in ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT') then
    update public.people set sms_opt_out_at = coalesce(sms_opt_out_at, now()),
           sms_opt_out_source = coalesce(sms_opt_out_source, 'stop_reply')
     where phone = p_phone;
    update public.outbound_messages set status = 'canceled', error = 'opted_out'
     where status = 'queued' and person_id in (select id from public.people where phone = p_phone);
    return 'stop';
  elsif v_w in ('START', 'YES', 'UNSTOP') then
    update public.people set sms_opt_out_at = null, sms_opt_out_source = null,
           phone_confirmed_at = coalesce(phone_confirmed_at, case when sms_opt_in_at is not null then now() end)
     where phone = p_phone;
    return 'start';
  elsif v_w = 'HELP' then
    return 'help';
  end if;
  return 'other';
end $$;

-- Marks a number as theirs when the app confirms it some other way.
create function public.confirm_sms_phone(p_person_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.people set phone_confirmed_at = coalesce(phone_confirmed_at, now())
   where id = p_person_id and phone is not null and sms_opt_in_at is not null
$$;

create function public.claim_messages(p_limit integer default 50, p_now timestamptz default now())
returns table (id uuid, phone text, body text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  update public.outbound_messages m set status = 'canceled', error = 'expired'
   where m.status = 'queued' and m.expires_at is not null and m.expires_at <= p_now;
  update public.outbound_messages m set status = 'canceled', error = 'ineligible'
    from public.people p
   where p.id = m.person_id and m.status = 'queued'
     and (p.status <> 'active' or p.phone is null or p.sms_opt_in_at is null or p.sms_opt_out_at is not null);

  return query
  with c as (
    select m.id from public.outbound_messages m
      join public.people p on p.id = m.person_id
      join public.schools sc on sc.id = m.school_id
     where m.status = 'queued' and m.send_after <= p_now and p.phone_confirmed_at is not null
       and extract(hour from p_now at time zone sc.timezone) between 8 and 20
     order by m.send_after
     limit p_limit
       for update of m skip locked)
  update public.outbound_messages m set status = 'sending', attempts = m.attempts + 1
    from c
   where m.id = c.id
  returning m.id, (select p.phone from public.people p where p.id = m.person_id), m.body;
end $$;

create function public.finish_message(p_id uuid, p_ok boolean, p_provider_id text default null,
  p_error text default null) returns void
language sql security definer set search_path = '' as $$
  update public.outbound_messages
     set status = case when p_ok then 'sent' when attempts < 3 then 'queued' else 'failed' end,
         sent_at = case when p_ok then now() else sent_at end,
         provider_id = coalesce(p_provider_id, provider_id),
         error = case when p_ok then null else p_error end,
         send_after = case when not p_ok and attempts < 3 then now() + interval '5 minutes' else send_after end
   where id = p_id and status = 'sending'
$$;

revoke all on function public._sms_clean(text, integer), public._sms_body(text, text, timestamptz, timestamptz, text, text),
  public._enqueue_sms(uuid, text, uuid, uuid, text, timestamptz, uuid), public.signups_promoted_text(),
  public.enqueue_reminders(timestamptz), public._enqueue_shift_changed(uuid),
  public.message_shift(uuid, text), public.set_sms_opt_in(text, text, text), public.sms_opt_out(),
  public.sms_inbound(text, text), public.confirm_sms_phone(uuid),
  public.claim_messages(integer, timestamptz), public.finish_message(uuid, boolean, text, text)
  from public, anon, authenticated;
grant execute on function public.sms_inbound(text, text), public.confirm_sms_phone(uuid),
  public.claim_messages(integer, timestamptz), public.finish_message(uuid, boolean, text, text)
  to service_role;
grant execute on function public.message_shift(uuid, text), public.set_sms_opt_in(text, text, text),
  public.sms_opt_out() to authenticated;

select cron.schedule('enqueue-reminders', '5 * * * *', 'select public.enqueue_reminders()');
