-- Bulk teacher actions that can be undone as a unit (pilot rules, part B). The client supplies the batch id,
-- so a double tap or a retry returns the stored result instead of doing the work twice. Each item runs in
-- its own subtransaction: one bad row is skipped with a reason, never fatal.

create table public.batches (
  id uuid primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  kind text not null check (kind in ('review', 'add_hours', 'add_to_shift', 'remove')),
  created_by uuid not null references public.people (id),
  created_at timestamptz not null default now(),
  result jsonb,
  voided_at timestamptz,
  voided_by uuid references public.people (id),
  void_reason text,
  constraint batches_void_complete check (
    (voided_at is null) = (voided_by is null) and (voided_at is null) = (void_reason is null))
);
create index batches_school on public.batches (school_id, created_at desc);

create table public.batch_items (
  id bigint generated always as identity primary key,
  batch_id uuid not null references public.batches (id) on delete cascade,
  signup_id uuid references public.signups (id),
  entry_id uuid references public.hours_entries (id),
  before jsonb not null default '{}',
  undo_result text
);
create index batch_items_batch on public.batch_items (batch_id);

alter table public.batches enable row level security;
alter table public.batch_items enable row level security;
create policy batches_read on public.batches for select to authenticated
  using (public.is_teacher() and school_id = public.current_school_id());
create policy batch_items_read on public.batch_items for select to authenticated
  using (public.is_teacher() and exists (
    select 1 from public.batches b where b.id = batch_id and b.school_id = public.current_school_id()));
grant select on public.batches, public.batch_items to authenticated;

-- ---------- internals ----------

-- Claims the batch id. Returns the stored result when this exact batch already ran, null when the
-- caller should do the work, and refuses an id used for anything else.
create function public._batch_open(p_id uuid, p_kind text, p_actor uuid, p_school uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.batches;
begin
  if p_id is null then raise exception 'batch_id_required'; end if;
  insert into public.batches (id, school_id, kind, created_by) values (p_id, p_school, p_kind, p_actor)
  on conflict (id) do nothing;
  if found then return null; end if;
  select * into b from public.batches where id = p_id;
  if b.school_id <> p_school or b.kind <> p_kind or b.created_by <> p_actor or b.result is null then
    raise exception 'batch_id_in_use';
  end if;
  return b.result;
end $$;

create function public._batch_close(p_id uuid, p_applied integer, p_skipped jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  update public.batches
     set result = jsonb_build_object('batch_id', p_id, 'applied', p_applied, 'skipped', p_skipped)
   where id = p_id
  returning result
$$;

create function public._batch_ids(p_ids uuid[]) returns uuid[]
language plpgsql immutable set search_path = '' as $$
declare v uuid[];
begin
  select coalesce(array_agg(distinct x), '{}') into v from unnest(p_ids) x where x is not null;
  if cardinality(v) > 500 then raise exception 'batch_too_large'; end if;
  return v;
end $$;

-- ---------- bulk actions ----------

create function public.bulk_review(p_batch_id uuid, p_signup_ids uuid[], p_present boolean,
  p_include_flagged boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; v_prev jsonb; v_ids uuid[]; v_id uuid;
  v_applied integer := 0; v_skipped jsonb := '[]';
  g public.signups; s public.shifts; se public.sessions; v_entry uuid; v_set text;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if p_present is null then raise exception 'present_required'; end if;
  v_set := case when p_present then 'present' else 'absent' end;
  v_ids := public._batch_ids(p_signup_ids);
  v_prev := public._batch_open(p_batch_id, 'review', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  foreach v_id in array v_ids loop
    begin
      select g2.* into g from public.signups g2 join public.shifts s2 on s2.id = g2.shift_id
       where g2.id = v_id and s2.school_id = v_t.school_id;
      if not found or g.state <> 'active' then raise exception 'signup_not_found'; end if;
      if g.slot <> 'confirmed' then raise exception 'waitlisted_cannot_attend'; end if;
      select * into s from public.shifts where id = g.shift_id;
      if now() < s.starts_at then raise exception 'shift_not_started'; end if;
      if g.review_status = v_set then raise exception 'no_change'; end if;
      select * into se from public.sessions where signup_id = g.id;
      if p_present and found and se.needs_attention and not p_include_flagged then
        raise exception 'needs_attention';
      end if;

      perform public._review_signup(g.id, p_present, v_t.id);
      v_entry := null;
      if p_present then
        select id into v_entry from public.hours_entries
         where signup_id = g.id and kind = 'shift' and voided_at is null limit 1;
      end if;
      insert into public.batch_items (batch_id, signup_id, entry_id, before)
      values (p_batch_id, g.id, v_entry, jsonb_build_object(
        'set', v_set,
        'review_status', g.review_status, 'reviewed_by', g.reviewed_by, 'reviewed_at', g.reviewed_at,
        'session_existed', se.id is not null, 'session_checked_out_at', se.checked_out_at,
        'session_attention_cleared_at', se.attention_cleared_at,
        'session_attention_cleared_by', se.attention_cleared_by));
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', v_id, 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch_id, v_applied, v_skipped);
end $$;

create function public.bulk_add_hours(p_batch_id uuid, p_person_ids uuid[], p_hours numeric, p_reason text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; v_prev jsonb; v_ids uuid[]; v_id uuid;
  v_applied integer := 0; v_skipped jsonb := '[]'; v_entry uuid;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if p_hours is null or p_hours = 0 then raise exception 'bad_hours'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  v_ids := public._batch_ids(p_person_ids);
  v_prev := public._batch_open(p_batch_id, 'add_hours', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  foreach v_id in array v_ids loop
    begin
      if not exists (select 1 from public.people where id = v_id and school_id = v_t.school_id
                        and role = 'student' and status = 'active') then
        raise exception 'person_not_found';
      end if;
      insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
      values (v_t.school_id, v_id, 'manual', p_hours, trim(p_reason), v_t.id)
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

create function public.bulk_add_to_shift(p_batch_id uuid, p_shift_id uuid, p_person_ids uuid[],
  p_override boolean default false, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; v_prev jsonb; v_ids uuid[]; v_id uuid;
  v_applied integer := 0; v_skipped jsonb := '[]'; g public.signups;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.shifts where id = p_shift_id and school_id = v_t.school_id) then
    raise exception 'shift_not_found';
  end if;
  if p_override and length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  v_ids := public._batch_ids(p_person_ids);
  v_prev := public._batch_open(p_batch_id, 'add_to_shift', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  foreach v_id in array v_ids loop
    begin
      g := public._add_signup(p_shift_id, v_id, v_t.id, p_override, p_reason);
      insert into public.batch_items (batch_id, signup_id, before)
      values (p_batch_id, g.id, jsonb_build_object('person_id', v_id, 'slot', g.slot));
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', v_id, 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch_id, v_applied, v_skipped);
end $$;

create function public.bulk_remove(p_batch_id uuid, p_signup_ids uuid[], p_reason text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; v_prev jsonb; v_ids uuid[]; v_id uuid;
  v_applied integer := 0; v_skipped jsonb := '[]'; g public.signups;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  v_ids := public._batch_ids(p_signup_ids);
  v_prev := public._batch_open(p_batch_id, 'remove', v_t.id, v_t.school_id);
  if v_prev is not null then return v_prev; end if;

  foreach v_id in array v_ids loop
    begin
      select g2.* into g from public.signups g2 join public.shifts s2 on s2.id = g2.shift_id
       where g2.id = v_id and s2.school_id = v_t.school_id;
      if not found then raise exception 'signup_not_found'; end if;
      perform public._remove_signup(g.id, p_reason, v_t.id);
      insert into public.batch_items (batch_id, signup_id, before)
      values (p_batch_id, g.id, jsonb_build_object('slot', g.slot, 'review_status', g.review_status));
      v_applied := v_applied + 1;
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('id', v_id, 'reason', sqlerrm);
    end;
  end loop;
  return public._batch_close(p_batch_id, v_applied, v_skipped);
end $$;

-- ---------- undo ----------

create function public.undo_batch(p_batch_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.people; b public.batches; it public.batch_items;
  v_reverted integer := 0; v_skipped jsonb := '[]';
  g public.signups; s public.shifts; v_slot text; v_reason text;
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

      elsif b.kind = 'remove' then
        select * into g from public.signups where id = it.signup_id;
        if g.state <> 'removed' then raise exception 'changed_since'; end if;
        select * into s from public.shifts where id = g.shift_id for update;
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

-- New functions are executable by everyone until revoked; only the grants below open them.
revoke all on function
  public._batch_open(uuid, text, uuid, uuid), public._batch_close(uuid, integer, jsonb),
  public._batch_ids(uuid[]), public.bulk_review(uuid, uuid[], boolean, boolean),
  public.bulk_add_hours(uuid, uuid[], numeric, text), public.bulk_add_to_shift(uuid, uuid, uuid[], boolean, text),
  public.bulk_remove(uuid, uuid[], text), public.undo_batch(uuid, text)
  from public, anon, authenticated;

grant execute on function
  public.bulk_review(uuid, uuid[], boolean, boolean),
  public.bulk_add_hours(uuid, uuid[], numeric, text),
  public.bulk_add_to_shift(uuid, uuid, uuid[], boolean, text),
  public.bulk_remove(uuid, uuid[], text),
  public.undo_batch(uuid, text)
  to authenticated;
