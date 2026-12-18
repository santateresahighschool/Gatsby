-- ADR 0020: texts go through Textbelt. Reworks the dormant outbox (20261218110200, 20261218110800):
-- Gatsby: prefix and no links in every body, 6 second undo, quiet hours at enqueue, an out-of-quota hold that
-- never burns retries, T-30 reminders, check-out questions with texted answers, and code-confirmed numbers.

-- ---------- outbox shape ----------

alter table public.outbound_messages drop constraint if exists outbound_messages_status_check;
alter table public.outbound_messages add constraint outbound_messages_status_check
  check (status in ('queued', 'sending', 'sent', 'failed', 'canceled', 'held'));
-- Extend the allowed kinds in place (exact constraint name only), so kinds added by other migrations survive in either apply order.
do $$
declare d text; v text[];
begin
  select pg_get_constraintdef(oid) into d from pg_constraint
   where conrelid = 'public.outbound_messages'::regclass and conname = 'outbound_messages_kind_check';
  select array_agg(distinct x) into v from unnest(array_cat(
    coalesce((select array_agg(m[1]) from regexp_matches(coalesce(d, ''), '''([a-z_0-9]+)''::text', 'g') m), '{}'),
    array['reminder', 'promoted', 'shift_changed', 'shift_note', 'checkout_ask', 'checkout_reply', 'code', 'reply'])) x;
  alter table public.outbound_messages drop constraint if exists outbound_messages_kind_check;
  -- An ARRAY[...] literal, so the next re-run can read the kinds back out of the stored definition.
  execute 'alter table public.outbound_messages add constraint outbound_messages_kind_check check (kind = any (array['
    || (select string_agg(quote_literal(x), ', ' order by x) from unnest(v) x) || ']))';
end $$;

update public.outbound_messages set body = left('Gatsby: ' || body, 160) where body not like 'Gatsby:%';
alter table public.outbound_messages drop constraint if exists outbound_messages_body_check;
alter table public.outbound_messages drop constraint if exists outbound_body_rules;
alter table public.outbound_messages add constraint outbound_body_rules check (
  body like 'Gatsby:%' and length(body) <= 160
  and body !~* '(https?:|www\.|//|\m[a-z0-9-]+\.(com|org|net|edu|gov|us|io|app|co|ly|me|dev)\M)') not valid;

-- Sends wait six seconds in the outbox so Undo can pull them back.
alter table public.outbound_messages add column if not exists claimed_at timestamptz;
alter table public.outbound_messages alter column send_after set default now() + interval '6 seconds';
create unique index if not exists outbound_one_ask on public.outbound_messages (signup_id)
  where kind = 'checkout_ask' and status <> 'canceled';

-- Teachers read the outbox but never a code.
drop policy if exists outbound_read on public.outbound_messages;
create policy outbound_read on public.outbound_messages for select to authenticated
  using (person_id = public.current_person_id()
         or (kind <> 'code' and public.is_teacher() and school_id = public.current_school_id()));

-- ---------- quiet hours, prefix, bodies ----------

create or replace function public._next_send_at(p_at timestamptz, p_tz text) returns timestamptz
language plpgsql immutable set search_path = '' as $$
declare z timestamp := p_at at time zone p_tz; h integer := extract(hour from p_at at time zone p_tz);
begin
  if h between 8 and 20 then return p_at; end if;
  if h < 8 then return (date_trunc('day', z) + interval '8 hours') at time zone p_tz; end if;
  return (date_trunc('day', z) + interval '1 day 8 hours') at time zone p_tz;
end $$;

create or replace function public._sms_body(p_kind text, p_title text, p_start timestamptz, p_end timestamptz,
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
    when 'reminder' then 'Gatsby: ' || t || ' starts at ' || v_time || v_in || '.'
    when 'promoted' then 'Gatsby: you are in for ' || t || ' on ' || v_day || ' at ' || v_time || v_in || '. A spot opened up.'
    when 'shift_changed' then 'Gatsby: ' || t || ' is now ' || v_day || ' at ' || v_time || v_in || '.'
    when 'checkout_ask' then 'Gatsby: you checked in to ' || t || ' but not out. When did you leave? Reply with a time like 4:30pm.'
  end;
end $$;

drop function if exists public._enqueue_sms(uuid, text, uuid, uuid, text, timestamptz, uuid);
create or replace function public._enqueue_sms(p_person uuid, p_kind text, p_shift uuid, p_signup uuid, p_body text,
  p_expires timestamptz, p_by uuid default null, p_at timestamptz default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_n integer; v_tz text; v_after timestamptz; v_body text;
begin
  select p.* into v_p from public.people p
    join public.person_sms s on s.person_id = p.id
   where p.id = p_person and p.status = 'active'
     and s.sms_opt_in_at is not null and s.sms_opt_out_at is null;
  if not found then return false; end if;
  select timezone into v_tz from public.schools where id = v_p.school_id;
  v_after := public._next_send_at(coalesce(p_at, now() + interval '6 seconds'), v_tz);
  v_body := case when p_body like 'Gatsby:%' then p_body else 'Gatsby: ' || p_body end;

  if p_kind = 'reminder' then
    insert into public.outbound_messages (school_id, person_id, kind, shift_id, signup_id, body, send_after, expires_at, created_by)
    values (v_p.school_id, p_person, p_kind, p_shift, p_signup, v_body, v_after, p_expires, p_by)
    on conflict (signup_id) where kind = 'reminder' and status <> 'canceled' do nothing;
  elsif p_kind = 'checkout_ask' then
    insert into public.outbound_messages (school_id, person_id, kind, shift_id, signup_id, body, send_after, expires_at, created_by)
    values (v_p.school_id, p_person, p_kind, p_shift, p_signup, v_body, v_after, p_expires, p_by)
    on conflict (signup_id) where kind = 'checkout_ask' and status <> 'canceled' do nothing;
  elsif p_kind = 'shift_changed' then
    insert into public.outbound_messages (school_id, person_id, kind, shift_id, signup_id, body, send_after, expires_at, created_by)
    values (v_p.school_id, p_person, p_kind, p_shift, p_signup, v_body, v_after, p_expires, p_by)
    on conflict (signup_id) where kind = 'shift_changed' and status = 'queued'
      do update set body = excluded.body, expires_at = excluded.expires_at, send_after = excluded.send_after;
  else
    insert into public.outbound_messages (school_id, person_id, kind, shift_id, signup_id, body, send_after, expires_at, created_by)
    values (v_p.school_id, p_person, p_kind, p_shift, p_signup, v_body, v_after, p_expires, p_by);
  end if;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

-- ---------- T-30 reminders and check-out questions ----------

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
  loop
    if public._enqueue_sms(r.person_id, 'reminder', r.shift_id, r.signup_id,
         public._sms_body('reminder', r.title, r.starts_at, r.ends_at, r.timezone, r.location), r.starts_at,
         null, greatest(p_now, r.starts_at - interval '30 minutes')) then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

create table if not exists public.checkout_proposals (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  signup_id uuid not null references public.signups (id) on delete cascade,
  person_id uuid not null references public.people (id),
  leave_at timestamptz not null,
  reply text not null,
  status text not null default 'pending' check (status in ('pending', 'applied', 'dismissed')),
  created_at timestamptz not null default now(),
  decided_by uuid references public.people (id),
  decided_at timestamptz
);
create unique index if not exists checkout_one_pending on public.checkout_proposals (session_id) where status = 'pending';
alter table public.checkout_proposals enable row level security;
grant select on public.checkout_proposals to authenticated;
drop policy if exists checkout_read on public.checkout_proposals;
create policy checkout_read on public.checkout_proposals for select to authenticated
  using (person_id = public.current_person_id() or (public.is_teacher() and school_id = public.current_school_id()));

-- Checked in, never checked out (or closed by the stale sweep): ask once, ten minutes after the shift ends.
create or replace function public.enqueue_checkout_asks(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; v_n integer := 0;
begin
  for r in
    select se.id as session_id, g.id as signup_id, se.person_id, s.id as shift_id, s.ends_at, ev.title, sc.timezone
      from public.sessions se
      join public.signups g on g.id = se.signup_id
      join public.shifts s on s.id = se.shift_id
      join public.events ev on ev.id = s.event_id
      join public.schools sc on sc.id = s.school_id
     where (se.checked_out_at is null or se.auto_closed) and g.review_status = 'pending'
       and s.ends_at <= p_now - interval '10 minutes' and s.ends_at > p_now - interval '36 hours'
       and not exists (select 1 from public.checkout_proposals cp where cp.session_id = se.id)
  loop
    if public._enqueue_sms(r.person_id, 'checkout_ask', r.shift_id, r.signup_id,
         public._sms_body('checkout_ask', r.title, r.ends_at, r.ends_at, r.timezone, null), r.ends_at + interval '36 hours',
         null, greatest(p_now, r.ends_at + interval '10 minutes')) then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

-- ---------- replies (service role) ----------

-- The text a reply answers: webhookData carries our message id, textId is the fallback.
create or replace function public.texts_context(p_data text, p_text_id text)
returns table (message_id uuid, kind text, person_id uuid, phone text, checked_in_at timestamptz,
               ends_at timestamptz, timezone text, title text)
language sql stable security definer set search_path = '' as $$
  select m.id, m.kind, m.person_id, s.phone, se.checked_in_at, sh.ends_at, sc.timezone, ev.title
    from public.outbound_messages m
    join public.person_sms s on s.person_id = m.person_id
    join public.schools sc on sc.id = m.school_id
    left join public.sessions se on se.signup_id = m.signup_id
    left join public.shifts sh on sh.id = m.shift_id
    left join public.events ev on ev.id = sh.event_id
   where (case when p_data ~ '^[0-9a-f-]{36}$' then m.id = p_data::uuid else m.provider_id = p_text_id end)
   limit 1
$$;

-- A parsed leave time becomes a proposal. It never edits the session or credits hours; review does that.
create or replace function public.propose_checkout(p_message_id uuid, p_from text, p_leave_at timestamptz, p_reply text)
returns text
language plpgsql security definer set search_path = '' as $$
declare m public.outbound_messages; s public.person_sms; se public.sessions; sh public.shifts; g public.signups;
begin
  select * into m from public.outbound_messages where id = p_message_id and kind = 'checkout_ask';
  if not found then return 'no_session'; end if;
  select * into s from public.person_sms where person_id = m.person_id;
  if regexp_replace(coalesce(p_from, ''), '\D', '', 'g') <> regexp_replace(s.phone, '\D', '', 'g') then return 'wrong_number'; end if;
  select * into se from public.sessions where signup_id = m.signup_id;
  select * into g from public.signups where id = m.signup_id;
  if se.id is null then return 'no_session'; end if;
  if g.review_status <> 'pending' then return 'already_reviewed'; end if;
  select * into sh from public.shifts where id = se.shift_id;
  if p_leave_at < se.checked_in_at or p_leave_at > least(now() + interval '1 minute', sh.ends_at + interval '2 hours') then
    return 'out_of_range';
  end if;
  update public.checkout_proposals set status = 'dismissed', decided_at = now() where session_id = se.id and status = 'pending';
  insert into public.checkout_proposals (school_id, session_id, signup_id, person_id, leave_at, reply)
  values (m.school_id, se.id, g.id, m.person_id, p_leave_at, left(p_reply, 200));
  update public.sessions set attention_cleared_at = null, attention_cleared_by = null,
         attention_reasons = case when 'texted_checkout' = any (attention_reasons) then attention_reasons
                                  else array_append(attention_reasons, 'texted_checkout') end
   where id = se.id;
  return 'ok';
end $$;

-- A text back to the person who just wrote in (help, thanks, a time that did not fit).
create or replace function public.texts_reply(p_message_id uuid, p_body text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare m public.outbound_messages;
begin
  select * into m from public.outbound_messages where id = p_message_id;
  if not found then return false; end if;
  return public._enqueue_sms(m.person_id, 'reply', m.shift_id, null, p_body, now() + interval '1 day');
end $$;

-- Pham accepts or dismisses a proposal. Accepting sets the check-out time; credit still waits for review.
create or replace function public.decide_checkout_proposal(p_id uuid, p_apply boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; cp public.checkout_proposals;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.checkout_proposals set status = case when p_apply then 'applied' else 'dismissed' end,
         decided_by = v_t.id, decided_at = now()
   where id = p_id and school_id = v_t.school_id and status = 'pending' returning * into cp;
  if not found then raise exception 'proposal_not_found'; end if;
  if p_apply then
    update public.sessions set checked_out_at = cp.leave_at, auto_closed = false where id = cp.session_id;
  end if;
  update public.sessions set attention_cleared_at = now(), attention_cleared_by = v_t.id
   where id = cp.session_id and attention_cleared_at is null;
end $$;

-- ---------- outbox: hold, release, undo ----------

-- Textbelt said "Out of quota". The message waits, and the failed attempt is not counted.
create or replace function public.hold_message(p_id uuid, p_error text default 'out_of_quota') returns void
language sql security definer set search_path = '' as $$
  update public.outbound_messages set status = 'held', error = p_error, attempts = greatest(attempts - 1, 0)
   where id = p_id and status = 'sending'
$$;

create or replace function public.release_held_messages() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  update public.outbound_messages set status = 'queued', error = null where status = 'held';
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Undo for a teacher's shift text: only what has not been claimed yet.
create or replace function public.undo_shift_texts(p_shift_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_n integer;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.outbound_messages set status = 'canceled', error = 'undone'
   where shift_id = p_shift_id and kind = 'shift_note' and created_by = v_t.id and school_id = v_t.school_id
     and status = 'queued' and send_after > now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function public.message_shift(p_shift_id uuid, p_body text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; s public.shifts; g record; v_n integer := 0;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select * into s from public.shifts where id = p_shift_id and school_id = v_t.school_id;
  if not found then raise exception 'shift_not_found'; end if;
  if length(coalesce(p_body, '')) > 152 then raise exception 'message_too_long'; end if;
  if p_body is null or p_body !~ '^[A-Za-z0-9 .,:;!?''"()/&@#%+*=_$-]+$' then raise exception 'message_chars'; end if;
  if ('Gatsby: ' || p_body) ~* '(https?:|www\.|//|\m[a-z0-9-]+\.(com|org|net|edu|gov|us|io|app|co|ly|me|dev)\M)' then
    raise exception 'message_has_link';
  end if;
  if s.ends_at <= now() then raise exception 'shift_ended'; end if;
  for g in select id, person_id from public.signups
            where shift_id = s.id and state = 'active' and slot = 'confirmed' loop
    if public._enqueue_sms(g.person_id, 'shift_note', s.id, g.id, p_body, s.ends_at, v_t.id) then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

create or replace function public.claim_messages(p_limit integer default 50, p_now timestamptz default now())
returns table (id uuid, phone text, body text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_off uuid[] := '{}';
begin
  -- The school-level texts switch (school_settings migration). Dynamic, so this creates cleanly before that function exists.
  if to_regprocedure('public.school_setting(uuid,text)') is not null then
    execute 'select coalesce(array_agg(sc.id), ''{}'') from public.schools sc where public.school_setting(sc.id, ''feature.texts'') is distinct from ''true''::jsonb' into v_off;
  end if;
  -- A batch that crashed mid-send leaves rows in sending; after 15 minutes they go back to the queue.
  update public.outbound_messages m set status = 'queued'
   where m.status = 'sending' and m.claimed_at < p_now - interval '15 minutes';
  update public.outbound_messages m set status = 'canceled', error = 'expired'
   where m.status in ('queued', 'held') and m.expires_at is not null and m.expires_at <= p_now;
  update public.outbound_messages m set status = 'canceled', error = 'ineligible'
    from public.people p
   where p.id = m.person_id and m.status in ('queued', 'held')
     and (p.status <> 'active'
          or not exists (select 1 from public.person_sms s
                          where s.person_id = p.id and s.sms_opt_in_at is not null and s.sms_opt_out_at is null));

  return query
  with c as (
    select m.id from public.outbound_messages m
      join public.person_sms s on s.person_id = m.person_id
      join public.schools sc on sc.id = m.school_id
     where m.status = 'queued' and m.send_after <= p_now and m.school_id <> all (v_off)
       and (s.phone_confirmed_at is not null or m.kind = 'code')
       and extract(hour from p_now at time zone sc.timezone) between 8 and 20
     order by m.send_after
     limit p_limit
       for update of m skip locked)
  update public.outbound_messages m set status = 'sending', attempts = m.attempts + 1, claimed_at = p_now
    from c
   where m.id = c.id
  returning m.id, (select s.phone from public.person_sms s where s.person_id = m.person_id), m.body;
end $$;

-- A code leaves no trace in the outbox once it is sent.
create or replace function public.finish_message(p_id uuid, p_ok boolean, p_provider_id text default null,
  p_error text default null) returns void
language sql security definer set search_path = '' as $$
  update public.outbound_messages
     set status = case when p_ok then 'sent' when attempts < 3 then 'queued' else 'failed' end,
         sent_at = case when p_ok then now() else sent_at end,
         provider_id = coalesce(p_provider_id, provider_id),
         error = case when p_ok then null else p_error end,
         body = case when p_ok and kind = 'code' then 'Gatsby: code sent' else body end,
         send_after = case when not p_ok and attempts < 3 then now() + interval '5 minutes' else send_after end
   where id = p_id and status = 'sending'
$$;

-- ---------- numbers confirmed by code ----------

create table if not exists public.sms_codes (
  person_id uuid primary key references public.people (id) on delete cascade,
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  tries integer not null default 0,
  sent_at timestamptz not null default now()
);
alter table public.sms_codes enable row level security;

create or replace function public.set_sms_opt_in(p_phone text, p_source text default 'hours_tab',
  p_consent_version text default 'v1') returns public.person_sms
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_row public.person_sms;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s().-]', '', 'g');
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role not in ('student', 'staff') or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  if v_phone ~ '^[0-9]{10}$' then v_phone := '+1' || v_phone; end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'bad_phone'; end if;
  insert into public.person_sms as s (person_id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version)
  values (v_p.id, v_phone, now(), p_source, p_consent_version)
  on conflict (person_id) do update
    set phone_confirmed_at = case when s.phone is distinct from excluded.phone then null else s.phone_confirmed_at end,
        phone = excluded.phone, sms_opt_in_at = now(), sms_opt_in_source = excluded.sms_opt_in_source,
        sms_consent_version = excluded.sms_consent_version, sms_opt_out_at = null, sms_opt_out_source = null
  returning * into v_row;
  delete from public.sms_codes where person_id = v_p.id;
  return v_row;
end $$;

create or replace function public.start_phone_verify() returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; s public.person_sms; v_tz text; v_code text; c public.sms_codes;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role not in ('student', 'staff') then raise exception 'not_a_student'; end if;
  select * into s from public.person_sms where person_id = v_p.id and sms_opt_in_at is not null and sms_opt_out_at is null;
  if not found then raise exception 'no_number'; end if;
  if s.phone_confirmed_at is not null then return; end if;
  select timezone into v_tz from public.schools where id = v_p.school_id;
  if public._next_send_at(now(), v_tz) <> now() then raise exception 'quiet_hours'; end if;
  select * into c from public.sms_codes where person_id = v_p.id;
  if found and c.sent_at > now() - interval '60 seconds' then raise exception 'wait_to_resend'; end if;
  v_code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  insert into public.sms_codes as t (person_id, phone, code_hash, expires_at, tries, sent_at)
  values (v_p.id, s.phone, encode(extensions.digest(v_code || v_p.id::text, 'sha256'), 'hex'), now() + interval '10 minutes', 0, now())
  on conflict (person_id) do update set phone = excluded.phone, code_hash = excluded.code_hash,
    expires_at = excluded.expires_at, tries = 0, sent_at = excluded.sent_at;
  update public.outbound_messages set status = 'canceled', error = 'superseded'
   where person_id = v_p.id and kind = 'code' and status = 'queued';
  perform public._enqueue_sms(v_p.id, 'code', null, null, 'Gatsby: your code is ' || v_code || '. It works for 10 minutes.',
    now() + interval '10 minutes', v_p.id, now());
end $$;

create or replace function public.confirm_phone_code(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; c public.sms_codes; s public.person_sms;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found then raise exception 'not_a_student'; end if;
  select * into c from public.sms_codes where person_id = v_p.id for update;
  select * into s from public.person_sms where person_id = v_p.id;
  if not found or c.person_id is null or c.phone <> s.phone or c.expires_at < now() then raise exception 'code_expired'; end if;
  if c.tries >= 5 then raise exception 'too_many_tries'; end if;
  if c.code_hash <> encode(extensions.digest(coalesce(p_code, '') || v_p.id::text, 'sha256'), 'hex') then
    update public.sms_codes set tries = tries + 1 where person_id = v_p.id;
    return;
  end if;
  update public.person_sms set phone_confirmed_at = now() where person_id = v_p.id;
  delete from public.sms_codes where person_id = v_p.id;
end $$;

-- ---------- grants and schedule ----------

create or replace function public.send_texts() returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text; v_id bigint;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'texts_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then return null; end if;
  select net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb, timeout_milliseconds := 20000) into v_id;
  return v_id;
end $$;

revoke all on function public._next_send_at(timestamptz, text),
  public._enqueue_sms(uuid, text, uuid, uuid, text, timestamptz, uuid, timestamptz),
  public.enqueue_checkout_asks(timestamptz), public.texts_context(text, text),
  public.propose_checkout(uuid, text, timestamptz, text), public.texts_reply(uuid, text),
  public.decide_checkout_proposal(uuid, boolean), public.hold_message(uuid, text), public.release_held_messages(),
  public.undo_shift_texts(uuid), public.start_phone_verify(), public.confirm_phone_code(text), public.send_texts()
  from public, anon, authenticated;
revoke all on function public.enqueue_reminders(timestamptz), public.message_shift(uuid, text),
  public.set_sms_opt_in(text, text, text), public.claim_messages(integer, timestamptz),
  public.finish_message(uuid, boolean, text, text) from public, anon, authenticated;
grant execute on function public.texts_context(text, text), public.propose_checkout(uuid, text, timestamptz, text),
  public.texts_reply(uuid, text), public.hold_message(uuid, text), public.release_held_messages(),
  public.claim_messages(integer, timestamptz), public.finish_message(uuid, boolean, text, text) to service_role;
grant execute on function public.decide_checkout_proposal(uuid, boolean), public.undo_shift_texts(uuid),
  public.message_shift(uuid, text), public.set_sms_opt_in(text, text, text),
  public.start_phone_verify(), public.confirm_phone_code(text) to authenticated;

-- Reminders and check-out questions are found every five minutes, and the sender runs every minute.
-- The URL lives in Vault: select vault.create_secret('https://ourgatsby.com/api/texts/send', 'texts_url');
select cron.schedule('enqueue-reminders', '*/5 * * * *', 'select public.enqueue_reminders()');
select cron.schedule('enqueue-checkout-asks', '*/5 * * * *', 'select public.enqueue_checkout_asks()');
select cron.schedule('send-texts', '* * * * *', 'select public.send_texts()');
