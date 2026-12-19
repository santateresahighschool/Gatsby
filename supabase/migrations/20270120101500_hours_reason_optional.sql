-- A reason on a manual hours change is optional: a blank one is filled in with plain words the student reads in their history, instead of refusing the write. Same signature as before, so nothing that calls it changes.

create or replace function public.bulk_add_hours(p_batch_id uuid, p_person_ids uuid[], p_hours numeric, p_reason text,
  p_kind text default 'manual', p_pay text default 'unpaid', p_account_code text default null,
  p_effective_on date default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; v_prev jsonb; v_ids uuid[]; v_id uuid; v_at timestamptz;
  v_applied integer := 0; v_skipped jsonb := '[]'; v_entry uuid; v_why text;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if p_hours is null or p_hours = 0 then raise exception 'bad_hours'; end if;
  if p_kind not in ('manual', 'stipend') then raise exception 'bad_kind'; end if;
  if p_pay not in ('unpaid', 'paid') then raise exception 'bad_pay'; end if;
  select * into sc from public.schools where id = v_t.school_id;
  v_at := case when p_effective_on is null or p_effective_on = (now() at time zone sc.timezone)::date then now()
               else (p_effective_on + time '12:00') at time zone sc.timezone end;
  v_why := coalesce(nullif(trim(coalesce(p_reason, '')), ''), case when p_hours > 0 then 'Hours added by your adviser' else 'Hours adjusted by your adviser' end);
  v_ids := public._batch_ids(p_person_ids);
  v_prev := public._batch_open(p_batch_id, 'add_hours', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  foreach v_id in array v_ids loop
    begin
      if not exists (select 1 from public.people where id = v_id and school_id = v_t.school_id and status = 'active') then
        raise exception 'person_not_found';
      end if;
      insert into public.hours_entries (school_id, person_id, kind, hours, reason, effective_at, created_by, pay, account_code)
      values (v_t.school_id, v_id, p_kind, p_hours, v_why, v_at, v_t.id, p_pay, nullif(trim(coalesce(p_account_code, '')), ''))
      returning id into v_entry;
      insert into public.batch_items (batch_id, entry_id, before)
      values (p_batch_id, v_entry, jsonb_build_object('person_id', v_id));
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', v_id, 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch_id, v_applied, v_skipped);
end $$;

