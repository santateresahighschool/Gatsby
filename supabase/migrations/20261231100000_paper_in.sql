-- Paper In (ADR 0035): an admin photographs a paper sign-in sheet, a vision model reads it, and the admin
-- confirms drafted hours. The photo is never stored and this table holds no names: a scan row is only the
-- quota ledger and the link from a sheet to the undoable batch that credited it. 30 scans per school per
-- school-local calendar month, counted here so no client can skip it.

create table if not exists public.paper_scans (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  scanned_by uuid not null references public.people (id),
  scanned_at timestamptz not null default now(),
  month date not null,
  status text not null default 'reading' check (status in ('reading', 'read')),
  shift_id uuid references public.shifts (id) on delete set null,
  batch_id uuid references public.batches (id),
  model text
);
create index if not exists paper_scans_month on public.paper_scans (school_id, month);

alter table public.paper_scans enable row level security;
drop policy if exists paper_scans_read on public.paper_scans;
create policy paper_scans_read on public.paper_scans for select to authenticated
  using (public.is_admin() and school_id = public.current_school_id());
revoke all on public.paper_scans from anon, authenticated;
grant select on public.paper_scans to authenticated;

-- The first day of the school-local month that p_at falls in.
create or replace function public._paper_month(p_school uuid, p_at timestamptz) returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', p_at at time zone coalesce(
    (select timezone from public.schools where id = p_school), 'America/Los_Angeles'))::date
$$;

create or replace function public._paper_left(p_school uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, 30 - (select count(*) from public.paper_scans
                            where school_id = p_school and month = public._paper_month(p_school, now())))::integer
$$;

-- Scans left this month for the caller's school.
create or replace function public.paper_quota() returns integer
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  return public._paper_left(public.current_school_id());
end $$;

-- Spends one scan before the photo is sent to the model. Serialized per school so two admins cannot both
-- take the 30th.
create or replace function public.paper_scan_start(p_shift_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; v_id uuid;
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  if not exists (select 1 from public.shifts where id = p_shift_id and school_id = v_me.school_id) then
    raise exception 'shift_not_found';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('paper_scans:' || v_me.school_id::text, 0));
  if public._paper_left(v_me.school_id) <= 0 then raise exception 'paper_quota_used'; end if;
  insert into public.paper_scans (school_id, scanned_by, month, shift_id)
  values (v_me.school_id, v_me.id, public._paper_month(v_me.school_id, now()), p_shift_id)
  returning id into v_id;
  return jsonb_build_object('scan_id', v_id, 'left', public._paper_left(v_me.school_id));
end $$;

-- Marks the read done, or gives the scan back when the model failed so a dead request costs nothing.
create or replace function public.paper_scan_finish(p_scan_id uuid, p_ok boolean, p_model text default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_me public.people;
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  if p_ok then
    update public.paper_scans set status = 'read', model = left(p_model, 100)
     where id = p_scan_id and scanned_by = v_me.id and status = 'reading';
  else
    delete from public.paper_scans where id = p_scan_id and scanned_by = v_me.id and status = 'reading';
  end if;
  return public._paper_left(v_me.school_id);
end $$;

-- Credits the confirmed rows as one add_hours batch, so undo_batch voids them all. p_rows is
-- [{"person_id": uuid, "hours": number}]. The approver is the admin; nothing is credited without this call.
create or replace function public.paper_confirm(p_batch_id uuid, p_scan_id uuid, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me public.people; sc public.paper_scans; s public.shifts; ev public.events; v_prev jsonb; r jsonb;
  v_pid uuid; v_hours numeric; v_seen uuid[] := '{}'; v_reason text; v_entry uuid;
  v_applied integer := 0; v_skipped jsonb := '[]';
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'no_rows'; end if;
  if jsonb_array_length(p_rows) > 200 then raise exception 'batch_too_large'; end if;
  select * into sc from public.paper_scans where id = p_scan_id and school_id = v_me.school_id for update;
  if not found then raise exception 'scan_not_found'; end if;
  if sc.batch_id = p_batch_id then
    return public._batch_open(p_batch_id, 'add_hours', v_me.id, v_me.school_id);
  end if;
  if sc.status <> 'read' then raise exception 'scan_not_read'; end if;
  if sc.batch_id is not null and exists (select 1 from public.batches where id = sc.batch_id and voided_at is null) then
    raise exception 'already_confirmed';
  end if;
  select * into s from public.shifts where id = sc.shift_id;
  if not found then raise exception 'shift_not_found'; end if;
  select * into ev from public.events where id = s.event_id;
  v_prev := public._batch_open(p_batch_id, 'add_hours', v_me.id, v_me.school_id);
  if v_prev is not null then return v_prev; end if;
  update public.paper_scans set batch_id = p_batch_id where id = sc.id;
  v_reason := 'Paper sheet: ' || coalesce(nullif(trim(coalesce(s.role_name || ' ', '') || ev.title), ''), 'shift');

  for r in select * from jsonb_array_elements(p_rows) loop
    begin
      v_pid := (r ->> 'person_id')::uuid;
      v_hours := round((r ->> 'hours')::numeric, 2);
      if v_pid = any(v_seen) then raise exception 'duplicate_row'; end if;
      v_seen := v_seen || v_pid;
      if v_hours is null or v_hours <= 0 or v_hours > 12 then raise exception 'bad_hours'; end if;
      if not exists (select 1 from public.people where id = v_pid and school_id = v_me.school_id
                       and role = 'student' and status = 'active') then
        raise exception 'person_not_found';
      end if;
      -- A student the kiosk already credited for this shift is not paid twice.
      if exists (select 1 from public.hours_entries h join public.signups g on g.id = h.signup_id
                  where g.shift_id = s.id and h.person_id = v_pid and h.kind = 'shift' and h.voided_at is null) then
        raise exception 'already_credited';
      end if;
      insert into public.hours_entries (school_id, person_id, kind, hours, reason, effective_at, created_by)
      values (v_me.school_id, v_pid, 'manual', v_hours, v_reason, s.starts_at, v_me.id)
      returning id into v_entry;
      insert into public.batch_items (batch_id, entry_id, before)
      values (p_batch_id, v_entry, jsonb_build_object('person_id', v_pid, 'scan_id', sc.id));
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', r ->> 'person_id', 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch_id, v_applied, v_skipped);
end $$;

revoke all on function public._paper_month(uuid, timestamptz), public._paper_left(uuid), public.paper_quota(),
  public.paper_scan_start(uuid), public.paper_scan_finish(uuid, boolean, text), public.paper_confirm(uuid, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.paper_quota(), public.paper_scan_start(uuid),
  public.paper_scan_finish(uuid, boolean, text), public.paper_confirm(uuid, uuid, jsonb) to authenticated;
