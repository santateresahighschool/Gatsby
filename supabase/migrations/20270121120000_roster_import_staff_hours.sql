-- One importer for people and their past hours (ADR 0075). Two additions and no change to who may call what:
--   roster_import lets a row say role 'staff', so the same file path fills the Staff tab; a staff row lands active with
--   no grade and no power until an admin grants some (as a staff-link join already does), and undo removes an untouched
--   staff row the way it removes a student row.
--   roster_import_hours credits hours a file already holds (a SignUp.com report, last year's sheet) to people already on
--   the roster, found by address. It is one add_hours batch, so the existing undo_batch voids it. A row whose person
--   already holds an unvoided entry with the same reason is skipped as already_imported, so running the file twice
--   credits once. Raises not_an_admin, no_rows, too_many_rows, reason_required.
-- Idempotent.

create or replace function public.roster_import(p_batch uuid, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; v_prev jsonb; v_added integer; v_existing integer; v_off integer; v_skipped jsonb; v_res jsonb;
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'no_rows'; end if;
  if jsonb_array_length(p_rows) > 3000 then raise exception 'too_many_rows'; end if;
  v_prev := public._batch_open(p_batch, 'roster_import', v_me.id, v_me.school_id);
  if v_prev is not null then return v_prev; end if;

  -- on conflict covers a second admin importing the same address at the same moment.
  with scan as materialized (
    select s.*, case when (p_rows -> (s.idx - 1)) ->> 'role' = 'staff' then 'staff' else 'student' end as kind
      from public._roster_scan(v_me.school_id, p_rows) s
  ), ins as (
    insert into public.people (school_id, email, full_name, role, status, grade)
    select v_me.school_id, r.email, r.full_name, r.kind, 'active', case when r.kind = 'student' then r.grade end
      from scan r where r.verdict = 'new'
    on conflict (school_id, email) do nothing
    returning id, email
  ), logged as (
    insert into public.batch_items (batch_id, before)
    select p_batch, jsonb_build_object('person_id', i.id) from ins i returning 1
  )
  select (select count(*) from logged),
         (select count(*) from ins i join scan r on r.email = i.email and r.off_domain),
         (select count(*) from scan where verdict = 'exists'),
         (select coalesce(jsonb_agg(jsonb_build_object('row', idx, 'reason', verdict) order by idx), '[]')
            from scan where verdict not in ('new', 'exists'))
    into v_added, v_off, v_existing, v_skipped;

  v_res := jsonb_build_object('batch_id', p_batch, 'applied', v_added, 'existing', v_existing, 'off_domain', v_off, 'skipped', v_skipped);
  update public.batches set result = v_res where id = p_batch;
  return v_res;
end $$;

-- Same body as before with one change: a staff row nobody has touched goes too.
create or replace function public.roster_import_undo(p_batch uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me public.people; b public.batches; it public.batch_items; v_pid uuid; v_gone integer; v_removed integer := 0; v_kept integer := 0;
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  select * into b from public.batches where id = p_batch and school_id = v_me.school_id and kind = 'roster_import' for update;
  if not found then raise exception 'batch_not_found'; end if;
  if b.voided_at is not null then raise exception 'batch_already_undone'; end if;
  update public.batches set voided_at = now(), voided_by = v_me.id, void_reason = 'roster import undone' where id = b.id;

  for it in select * from public.batch_items where batch_id = b.id order by id loop
    v_pid := (it.before ->> 'person_id')::uuid;
    begin
      delete from public.people p
       where p.id = v_pid and p.school_id = v_me.school_id and p.auth_user_id is null and not p.is_admin
         and not exists (select 1 from public.memberships m where m.person_id = p.id)
         and not exists (select 1 from public.signups g where g.person_id = p.id)
         and not exists (select 1 from public.hours_entries h where h.person_id = p.id);
      get diagnostics v_gone = row_count;
    exception when others then
      v_gone := 0;
    end;
    if v_gone > 0 then
      v_removed := v_removed + 1;
      update public.batch_items set undo_result = 'reverted' where id = it.id;
    else
      v_kept := v_kept + 1;
      update public.batch_items set undo_result = 'kept' where id = it.id;
    end if;
  end loop;
  return jsonb_build_object('batch_id', b.id, 'removed', v_removed, 'kept', v_kept);
end $$;

-- Rows are {email, hours, on?} with on an optional school-local date (YYYY-MM-DD) the hours were worked. Result:
-- {batch_id, applied, skipped:[{row, reason}]} with reasons not_found, bad_hours and already_imported.
create or replace function public.roster_import_hours(p_batch uuid, p_rows jsonb, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me public.people; sc public.schools; v_prev jsonb; v_reason text := btrim(coalesce(p_reason, ''));
  r record; v_person uuid; v_hours numeric; v_on date; v_entry uuid; v_applied integer := 0; v_skipped jsonb := '[]';
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  if v_reason = '' or length(v_reason) > 200 then raise exception 'reason_required'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'no_rows'; end if;
  if jsonb_array_length(p_rows) > 3000 then raise exception 'too_many_rows'; end if;
  v_prev := public._batch_open(p_batch, 'add_hours', v_me.id, v_me.school_id);
  if v_prev is not null then return v_prev; end if;
  select * into sc from public.schools where id = v_me.school_id;

  for r in select o.n::integer as idx, o.x as x from jsonb_array_elements(p_rows) with ordinality as o(x, n) loop
    begin
      v_hours := case when (r.x ->> 'hours') ~ '^[0-9]{1,4}(\.[0-9]{1,2})?$' then (r.x ->> 'hours')::numeric end;
      if v_hours is null or v_hours <= 0 then raise exception 'bad_hours'; end if;
      select id into v_person from public.people
       where school_id = v_me.school_id and email = lower(btrim(coalesce(r.x ->> 'email', ''))) and status = 'active';
      if v_person is null then raise exception 'not_found'; end if;
      if exists (select 1 from public.hours_entries h
                  where h.person_id = v_person and h.reason = v_reason and h.voided_at is null) then
        raise exception 'already_imported';
      end if;
      v_on := case when (r.x ->> 'on') ~ '^\d{4}-\d{2}-\d{2}$' then (r.x ->> 'on')::date end;
      insert into public.hours_entries (school_id, person_id, kind, hours, reason, effective_at, created_by)
      values (v_me.school_id, v_person, 'manual', v_hours, v_reason,
              case when v_on is null or v_on >= (now() at time zone sc.timezone)::date then now()
                   else (v_on + time '12:00') at time zone sc.timezone end,
              v_me.id)
      returning id into v_entry;
      insert into public.batch_items (batch_id, entry_id, before) values (p_batch, v_entry, jsonb_build_object('person_id', v_person));
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('row', r.idx, 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch, v_applied, v_skipped);
end $$;

revoke all on function public.roster_import(uuid, jsonb), public.roster_import_undo(uuid), public.roster_import_hours(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.roster_import(uuid, jsonb), public.roster_import_undo(uuid), public.roster_import_hours(uuid, jsonb, text) to authenticated;
