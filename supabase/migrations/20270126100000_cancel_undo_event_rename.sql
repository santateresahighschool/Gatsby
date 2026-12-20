-- ADR 0087. Cancelling a shift can be undone without texts going out: the cancel texts settle for 2 minutes like a
-- schedule change, and undo_batch pulls back the ones still queued instead of queueing a "changed" text. A shift's
-- title is its event's, so edit_shifts renames the event for all its shifts instead of refusing a shared title.

-- ---------- cancel a shift: the same body, its texts wait 2 minutes so Undo can pull them back ----------

create or replace function public.cancel_shift(p_batch_id uuid, p_shift_id uuid, p_reason text, p_credit_present boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; s public.shifts; ev public.events; v_prev jsonb; g record; se public.sessions;
  v_applied integer := 0; v_skipped jsonb := '[]'; v_credited boolean; v_entry uuid;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  select * into s from public.shifts where id = p_shift_id and school_id = v_t.school_id for update;
  if not found then raise exception 'shift_not_found'; end if;
  v_prev := public._batch_open(p_batch_id, 'cancel_shift', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;
  if s.cancelled_at is not null then raise exception 'already_cancelled'; end if;
  select * into sc from public.schools where id = s.school_id;
  select * into ev from public.events where id = s.event_id;

  perform set_config('gatsby.hold_promotion', 'on', true);
  update public.shifts set cancelled_at = now(), cancel_reason = trim(p_reason) where id = s.id;
  insert into public.batch_items (batch_id, before) values (p_batch_id, jsonb_build_object('shift_id', s.id));

  for g in select * from public.signups where shift_id = s.id and state = 'active' order by seq loop
    begin
      select * into se from public.sessions where signup_id = g.id;
      v_credited := p_credit_present and g.slot = 'confirmed' and found and now() >= s.starts_at;
      if v_credited then
        if se.checked_out_at is null then
          update public.sessions set checked_out_at = least(now(), s.ends_at) where id = se.id;
        end if;
        perform public._credit_signup(g.id, v_t.id);
        select id into v_entry from public.hours_entries where signup_id = g.id and kind = 'shift' and voided_at is null;
        insert into public.batch_items (batch_id, signup_id, entry_id, before) values (p_batch_id, g.id, v_entry,
          jsonb_build_object('credited', true, 'review_status', g.review_status, 'reviewed_by', g.reviewed_by,
            'reviewed_at', g.reviewed_at, 'session_checked_out_at', se.checked_out_at, 'shift_id', s.id));
      else
        -- Removing a signup voids its hours; one already reviewed present keeps its verified credit and is reported instead.
        if g.review_status = 'present' then raise exception 'already_credited'; end if;
        perform public._remove_signup(g.id, 'cancelled: ' || trim(p_reason), v_t.id);
        insert into public.batch_items (batch_id, signup_id, before) values (p_batch_id, g.id,
          jsonb_build_object('credited', false, 'slot', g.slot, 'review_status', g.review_status, 'shift_id', s.id));
        if g.slot = 'confirmed' then
          perform public._enqueue_sms(g.person_id, 'shift_cancelled', s.id, g.id,
            'Gatsby: ' || coalesce(nullif(public._sms_clean(coalesce(s.role_name || ' ', '') || ev.title, 45), ''), 'Your shift')
              || ' ' || to_char(s.starts_at at time zone sc.timezone, 'Dy FMHH12:MI AM') || ' is cancelled.',
            s.ends_at, v_t.id, now() + interval '2 minutes');
        end if;
      end if;
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', g.id, 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch_id, v_applied, v_skipped);
end $$;

-- ---------- undo: the same body, a cancel_shift undo voids its queued texts and queues nothing ----------

create or replace function public.undo_batch(p_batch_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; b public.batches; it public.batch_items;
  v_reverted integer := 0; v_skipped jsonb := '[]';
  g public.signups; s public.shifts; v_slot text; v_reason text; v_sid uuid;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  select * into b from public.batches where id = p_batch_id and school_id = v_t.school_id for update;
  if not found then raise exception 'batch_not_found'; end if;
  if b.voided_at is not null then raise exception 'batch_already_undone'; end if;
  update public.batches set voided_at = now(), voided_by = v_t.id, void_reason = trim(p_reason) where id = b.id;
  v_reason := 'batch undone: ' || trim(p_reason);

  for it in select * from public.batch_items where batch_id = b.id order by id loop
    begin
      if b.kind = 'review' then
        select * into g from public.signups where id = it.signup_id for update;
        if g.review_status is distinct from (it.before ->> 'set') then raise exception 'changed_since'; end if;
        if it.before ->> 'set' = 'present' then
          update public.hours_entries set voided_at = now(), voided_by = v_t.id, void_reason = v_reason
           where signup_id = g.id and kind = 'shift' and voided_at is null;
        end if;
        if (it.before ->> 'session_existed')::boolean then
          update public.sessions
             set checked_out_at = (it.before ->> 'session_checked_out_at')::timestamptz,
                 attention_cleared_at = (it.before ->> 'session_attention_cleared_at')::timestamptz,
                 attention_cleared_by = (it.before ->> 'session_attention_cleared_by')::uuid
           where signup_id = g.id;
        elsif it.before ->> 'set' = 'present' then
          delete from public.sessions where signup_id = g.id;
        end if;
        update public.signups
           set review_status = it.before ->> 'review_status',
               reviewed_by = (it.before ->> 'reviewed_by')::uuid,
               reviewed_at = (it.before ->> 'reviewed_at')::timestamptz
         where id = g.id;
        if it.before ->> 'review_status' = 'present' then perform public._credit_signup(g.id, v_t.id); end if;

      elsif b.kind = 'add_hours' then
        update public.hours_entries set voided_at = now(), voided_by = v_t.id, void_reason = v_reason
         where id = it.entry_id and voided_at is null;
        if not found then raise exception 'changed_since'; end if;

      elsif b.kind = 'add_to_shift' then
        if not exists (select 1 from public.signups where id = it.signup_id and state = 'active') then
          raise exception 'changed_since';
        end if;
        perform public._remove_signup(it.signup_id, v_reason, v_t.id);

      elsif b.kind = 'remove' or (b.kind = 'cancel_shift' and it.signup_id is not null and (it.before ->> 'credited')::boolean is false) then
        select * into g from public.signups where id = it.signup_id;
        if g.state <> 'removed' then raise exception 'changed_since'; end if;
        select * into s from public.shifts where id = g.shift_id for update;
        if b.kind = 'cancel_shift' then
          update public.shifts set cancelled_at = null, cancel_reason = null where id = s.id;
        end if;
        if exists (select 1 from public.signups where shift_id = g.shift_id and person_id = g.person_id and state = 'active') then
          raise exception 'already_signed_up';
        end if;
        v_slot := case when it.before ->> 'slot' = 'confirmed'
                        and (select count(*) from public.signups
                              where shift_id = g.shift_id and state = 'active' and slot = 'confirmed') < s.capacity
                       then 'confirmed' else 'waitlist' end;
        update public.signups
           set state = 'active', slot = v_slot,
               removed_reason = null, removed_by = null, removed_at = null
         where id = g.id;
        if it.before ->> 'review_status' = 'present' then perform public._credit_signup(g.id, v_t.id); end if;

      elsif b.kind = 'cancel_shift' and it.signup_id is null then
        update public.shifts set cancelled_at = null, cancel_reason = null where id = (it.before ->> 'shift_id')::uuid;
        -- Cancel texts still waiting are pulled back; one already sent stays sent, and nothing new is queued.
        update public.outbound_messages set status = 'canceled', error = 'undone'
         where shift_id = (it.before ->> 'shift_id')::uuid and kind = 'shift_cancelled' and status = 'queued'
           and signup_id in (select x.signup_id from public.batch_items x where x.batch_id = b.id);

      elsif b.kind = 'cancel_shift' then
        update public.shifts set cancelled_at = null, cancel_reason = null where id = (it.before ->> 'shift_id')::uuid;
        update public.hours_entries set voided_at = now(), voided_by = v_t.id, void_reason = v_reason
         where signup_id = it.signup_id and kind = 'shift' and voided_at is null;
        update public.sessions set checked_out_at = (it.before ->> 'session_checked_out_at')::timestamptz
         where signup_id = it.signup_id;
        update public.signups
           set review_status = it.before ->> 'review_status',
               reviewed_by = (it.before ->> 'reviewed_by')::uuid,
               reviewed_at = (it.before ->> 'reviewed_at')::timestamptz
         where id = it.signup_id;
        if it.before ->> 'review_status' = 'present' then perform public._credit_signup(it.signup_id, v_t.id); end if;

      elsif b.kind = 'create_night' then
        v_sid := (it.before ->> 'shift_id')::uuid;
        if exists (select 1 from public.signups where shift_id = v_sid) then raise exception 'changed_since'; end if;
        delete from public.shifts where id = v_sid;
        delete from public.events e where e.id = (it.before ->> 'event_id')::uuid
           and not exists (select 1 from public.shifts x where x.event_id = e.id);
      end if;

      update public.batch_items set undo_result = 'reverted' where id = it.id;
      v_reverted := v_reverted + 1;
    exception when others then
      update public.batch_items set undo_result = sqlerrm where id = it.id;
      v_skipped := v_skipped || jsonb_build_object('id', coalesce(it.signup_id, it.entry_id), 'reason', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('batch_id', b.id, 'reverted', v_reverted, 'skipped', v_skipped);
end $$;

-- ---------- edit: the same body, a title renames the event ----------

create or replace function public.edit_shifts(p_batch_id uuid, p_items jsonb, p_quiet boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; sc public.schools; v_prev jsonb; it record; v_id uuid; s public.shifts; ev public.events;
  v_start timestamptz; v_end timestamptz; v_cap integer; v_loc text; v_title text; v_before jsonb; v_after jsonb;
  v_applied integer := 0; v_skipped jsonb := '[]'; v_rows jsonb := '[]'; v_ids uuid[] := '{}'; v_texting integer;
  v_wait uuid[]; v_promoted uuid[] := '{}'; v_was text := current_setting('gatsby.quiet_schedule', true); v_res jsonb;
begin
  v_t := public._sched_actor();
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'bad_items'; end if;
  if jsonb_array_length(p_items) > 500 then raise exception 'batch_too_large'; end if;
  v_prev := public._sched_open(p_batch_id, 'edit', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;
  select * into sc from public.schools where id = v_t.school_id;
  update public.schedule_batches set quiet = coalesce(p_quiet, false) where id = p_batch_id;
  perform set_config('gatsby.quiet_schedule', case when p_quiet then 'on' else 'off' end, true);

  for it in select e from jsonb_array_elements(p_items) as x(e) loop
    v_id := null;
    begin
      v_id := (it.e ->> 'shift_id')::uuid;
      select * into s from public.shifts where id = v_id and school_id = v_t.school_id for update;
      if not found then raise exception 'shift_not_found'; end if;
      if not public.can('plan', s.event_id) then raise exception 'not_allowed'; end if;
      if s.cancelled_at is not null then raise exception 'cancelled'; end if;
      if (it.e ->> 'expected_updated_at') is not null and (it.e ->> 'expected_updated_at')::timestamptz <> s.updated_at then
        raise exception 'stale';
      end if;
      select * into ev from public.events where id = s.event_id for update;

      v_start := coalesce((it.e ->> 'start')::timestamptz, s.starts_at);
      v_end := coalesce((it.e ->> 'end')::timestamptz, s.ends_at);
      if (it.e ->> 'move_days') is not null then
        v_start := ((v_start at time zone sc.timezone) + make_interval(days => (it.e ->> 'move_days')::int)) at time zone sc.timezone;
        v_end := ((v_end at time zone sc.timezone) + make_interval(days => (it.e ->> 'move_days')::int)) at time zone sc.timezone;
      end if;
      if (it.e ->> 'delta_minutes') is not null then
        v_start := v_start + make_interval(mins => (it.e ->> 'delta_minutes')::int);
        v_end := v_end + make_interval(mins => (it.e ->> 'delta_minutes')::int);
      end if;
      v_cap := coalesce((it.e ->> 'capacity')::int, s.capacity);
      v_loc := case when it.e ? 'location' then nullif(trim(coalesce(it.e ->> 'location', '')), '') else s.location end;
      v_title := ev.title;
      -- The title is the event's, so a new one renames every shift of the event. title_if_single is the old key,
      -- read until the app that sends title is deployed.
      if coalesce(it.e ->> 'title', it.e ->> 'title_if_single') is not null then
        v_title := trim(coalesce(it.e ->> 'title', it.e ->> 'title_if_single'));
        if v_title = '' then raise exception 'title_required'; end if;
      end if;

      if v_end <= v_start then raise exception 'bad_times'; end if;
      if v_cap < 1 then raise exception 'bad_capacity'; end if;
      if v_cap < s.confirmed_count then raise exception 'below_confirmed'; end if;
      v_before := public._sched_snap(s, ev.title);
      if (v_start, v_end, v_cap, v_loc, v_title) is not distinct from (s.starts_at, s.ends_at, s.capacity, s.location, ev.title) then
        raise exception 'no_change';
      end if;
      if v_start <> s.starts_at and exists (select 1 from public.sessions se where se.shift_id = s.id and se.checked_in_at is not null) then
        raise exception 'started';
      end if;

      select coalesce(array_agg(g.id), '{}') into v_wait from public.signups g
       where g.shift_id = s.id and g.state = 'active' and g.slot = 'waitlist';
      if (v_start, v_end, v_cap, v_loc) is distinct from (s.starts_at, s.ends_at, s.capacity, s.location) then
        update public.shifts set starts_at = v_start, ends_at = v_end, capacity = v_cap, location = v_loc where id = s.id;
      end if;
      if v_title <> ev.title then update public.events set title = v_title where id = ev.id; end if;
      select * into s from public.shifts where id = v_id;
      v_promoted := v_promoted || array(select g.id from public.signups g
                                         where g.id = any (v_wait) and g.state = 'active' and g.slot = 'confirmed');
      v_after := public._sched_snap(s, v_title);
      insert into public.schedule_edits (batch_id, school_id, actor, shift_id, op, before, after)
      values (p_batch_id, v_t.school_id, v_t.id, s.id, 'edit', v_before, v_after);
      v_rows := v_rows || jsonb_build_object('id', s.id, 'updated_at', s.updated_at, 'starts_at', s.starts_at,
                                             'ends_at', s.ends_at, 'capacity', s.capacity, 'location', s.location);
      v_ids := v_ids || s.id;
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', coalesce(v_id::text, it.e ->> 'shift_id'), 'reason', sqlerrm);
    end;
  end loop;
  perform set_config('gatsby.quiet_schedule', coalesce(v_was, ''), true);

  select count(*) into v_texting from public.outbound_messages
   where shift_id = any (v_ids) and kind = 'shift_changed' and status = 'queued';
  -- A raised capacity can promote waitlisted students. That cannot be taken back, so such a batch offers no undo;
  -- promoted says how many, and promoted_signups lets "Don't text" pull their texts back.
  v_res := jsonb_build_object('batch_id', p_batch_id, 'applied', v_applied, 'skipped', v_skipped,
                              'texting', v_texting, 'rows', v_rows, 'promoted', cardinality(v_promoted),
                              'promoted_signups', to_jsonb(v_promoted));
  update public.schedule_batches set result = v_res where id = p_batch_id;
  return v_res;
end $$;
