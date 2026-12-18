-- Owner decision 2026-12-18: phone numbers and SMS consent are private. They move out of
-- people (which teachers can read) into person_sms, readable only by the person
-- themselves and the service role. Teachers see only an opted-in boolean (sms_status).

create table public.person_sms (
  person_id uuid primary key references public.people (id) on delete cascade,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  sms_opt_in_at timestamptz,
  sms_opt_in_source text,
  sms_consent_version text,
  sms_opt_out_at timestamptz,
  sms_opt_out_source text check (sms_opt_out_source in ('stop_reply', 'app')),
  phone_confirmed_at timestamptz
);
create index person_sms_phone on public.person_sms (phone);

alter table public.person_sms enable row level security;
grant select on public.person_sms to authenticated;
create policy person_sms_own on public.person_sms for select to authenticated
  using (person_id = public.current_person_id());

insert into public.person_sms (person_id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version,
                               sms_opt_out_at, sms_opt_out_source, phone_confirmed_at)
select id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version,
       sms_opt_out_at, sms_opt_out_source, phone_confirmed_at
  from public.people where phone is not null;

drop index public.people_phone;
alter table public.people
  drop column phone, drop column sms_opt_in_at, drop column sms_opt_in_source,
  drop column sms_consent_version, drop column sms_opt_out_at, drop column sms_opt_out_source,
  drop column phone_confirmed_at;

-- Teachers learn only whether a student is opted in.
create function public.sms_status() returns table (person_id uuid, opted_in boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(s.sms_opt_in_at is not null and s.sms_opt_out_at is null, false)
    from public.people p left join public.person_sms s on s.person_id = p.id
   where public.is_teacher() and p.school_id = public.current_school_id() and p.role = 'student'
$$;

create or replace function public._enqueue_sms(p_person uuid, p_kind text, p_shift uuid, p_signup uuid,
  p_body text, p_expires timestamptz, p_by uuid default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_n integer;
begin
  select p.* into v_p from public.people p
    join public.person_sms s on s.person_id = p.id
   where p.id = p_person and p.status = 'active'
     and s.sms_opt_in_at is not null and s.sms_opt_out_at is null;
  if not found then return false; end if;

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

drop function public.set_sms_opt_in(text, text, text);
create function public.set_sms_opt_in(p_phone text, p_source text default 'hours_tab',
  p_consent_version text default 'v1') returns public.person_sms
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_row public.person_sms;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s().-]', '', 'g');
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  if v_phone ~ '^[0-9]{10}$' then v_phone := '+1' || v_phone; end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'bad_phone'; end if;
  insert into public.person_sms as s (person_id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version)
  values (v_p.id, v_phone, now(), p_source, p_consent_version)
  on conflict (person_id) do update
    set phone_confirmed_at = case when s.phone is distinct from excluded.phone then null else s.phone_confirmed_at end,
        phone = excluded.phone, sms_opt_in_at = now(), sms_opt_in_source = excluded.sms_opt_in_source,
        sms_consent_version = excluded.sms_consent_version, sms_opt_out_at = null, sms_opt_out_source = null
  returning * into v_row;
  return v_row;
end $$;

create or replace function public.sms_opt_out() returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.people;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' then raise exception 'not_a_student'; end if;
  update public.person_sms set sms_opt_out_at = now(), sms_opt_out_source = 'app' where person_id = v_p.id;
  update public.outbound_messages set status = 'canceled', error = 'opted_out'
   where person_id = v_p.id and status = 'queued';
end $$;

create or replace function public.sms_inbound(p_phone text, p_body text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_w text := upper(btrim(coalesce(p_body, '')));
begin
  if v_w in ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT') then
    update public.person_sms set sms_opt_out_at = coalesce(sms_opt_out_at, now()),
           sms_opt_out_source = coalesce(sms_opt_out_source, 'stop_reply')
     where phone = p_phone;
    update public.outbound_messages set status = 'canceled', error = 'opted_out'
     where status = 'queued' and person_id in (select person_id from public.person_sms where phone = p_phone);
    return 'stop';
  elsif v_w in ('START', 'YES', 'UNSTOP') then
    update public.person_sms set sms_opt_out_at = null, sms_opt_out_source = null,
           phone_confirmed_at = coalesce(phone_confirmed_at, case when sms_opt_in_at is not null then now() end)
     where phone = p_phone;
    return 'start';
  elsif v_w = 'HELP' then
    return 'help';
  end if;
  return 'other';
end $$;

create or replace function public.confirm_sms_phone(p_person_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.person_sms set phone_confirmed_at = coalesce(phone_confirmed_at, now())
   where person_id = p_person_id and sms_opt_in_at is not null
$$;

create or replace function public.claim_messages(p_limit integer default 50, p_now timestamptz default now())
returns table (id uuid, phone text, body text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  update public.outbound_messages m set status = 'canceled', error = 'expired'
   where m.status = 'queued' and m.expires_at is not null and m.expires_at <= p_now;
  update public.outbound_messages m set status = 'canceled', error = 'ineligible'
    from public.people p
   where p.id = m.person_id and m.status = 'queued'
     and (p.status <> 'active'
          or not exists (select 1 from public.person_sms s
                          where s.person_id = p.id and s.sms_opt_in_at is not null and s.sms_opt_out_at is null));

  return query
  with c as (
    select m.id from public.outbound_messages m
      join public.person_sms s on s.person_id = m.person_id
      join public.schools sc on sc.id = m.school_id
     where m.status = 'queued' and m.send_after <= p_now and s.phone_confirmed_at is not null
       and extract(hour from p_now at time zone sc.timezone) between 8 and 20
     order by m.send_after
     limit p_limit
       for update of m skip locked)
  update public.outbound_messages m set status = 'sending', attempts = m.attempts + 1
    from c
   where m.id = c.id
  returning m.id, (select s.phone from public.person_sms s where s.person_id = m.person_id), m.body;
end $$;

revoke all on function public.sms_status(), public.set_sms_opt_in(text, text, text),
  public.sms_opt_out(), public.sms_inbound(text, text), public.confirm_sms_phone(uuid),
  public.claim_messages(integer, timestamptz), public.finish_message(uuid, boolean, text, text)
  from public, anon, authenticated;
grant execute on function public.sms_inbound(text, text), public.confirm_sms_phone(uuid),
  public.claim_messages(integer, timestamptz), public.finish_message(uuid, boolean, text, text)
  to service_role;
grant execute on function public.sms_status(), public.set_sms_opt_in(text, text, text),
  public.sms_opt_out() to authenticated;
