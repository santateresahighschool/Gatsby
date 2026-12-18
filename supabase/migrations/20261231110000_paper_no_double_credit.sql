-- Paper In: a student already credited for this shift by another confirmed paper scan is not paid twice when the same
-- sheet is scanned and confirmed again.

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
      if exists (select 1 from public.paper_scans ps
                   join public.batch_items bi on bi.batch_id = ps.batch_id
                   join public.hours_entries h on h.id = bi.entry_id and h.voided_at is null
                  where ps.shift_id = s.id and ps.id <> sc.id and h.person_id = v_pid) then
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

revoke all on function public.paper_confirm(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.paper_confirm(uuid, uuid, jsonb) to authenticated;
