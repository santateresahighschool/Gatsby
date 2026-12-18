-- Roster import by CSV or paste (ADR 0041). One batch adds student people rows for the caller's school, and the
-- batch can be taken back while the rows are still untouched. Reuses the batches table and _batch_open of the
-- bulk actions (pilot rules part B) with kind roster_import; each item's `before` carries the person id.
-- Idempotent: every statement can run twice.

-- ---------- batches.kind gains roster_import (rebuilt from pg_constraint so kinds added elsewhere survive) ----------

do $$
declare d text; v text[];
begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conrelid = 'public.batches'::regclass and conname = 'batches_kind_check';
  if d is not null and d not like '%roster_import%' then
    -- The definition prints as ARRAY['a'::text] or as '{a,b}'::text[]; the kind names are the words that are not syntax.
    select array_agg(distinct m[1]) into v from regexp_matches(d, '([a-z][a-z_0-9]*)', 'g') m
     where m[1] not in ('check', 'kind', 'any', 'array', 'text');
    v := array_append(v, 'roster_import');
    alter table public.batches drop constraint batches_kind_check;
    execute format('alter table public.batches add constraint batches_kind_check check (kind = any (%L::text[]))', v);
  end if;
end $$;

-- ---------- the one place a row is judged ----------

-- Judges every pasted row for one school. The verdict is the first that applies: name, email, grade (9 to 12 only),
-- duplicate (the same address again further down), exists (already on this school's roster, any role) or new.
-- off_domain marks an address outside the school's student domains: a personal address may sit on a roster (ADR 0039),
-- so it is allowed and only counted. Names collapse inner spaces; addresses are lowercased.
create or replace function public._roster_scan(p_school uuid, p_rows jsonb)
returns table (idx integer, email text, full_name text, grade smallint, verdict text, off_domain boolean)
language sql stable security definer set search_path = '' as $$
  with raw as (
    select o.n::integer as idx,
           lower(trim(coalesce(o.r ->> 'email', ''))) as email,
           regexp_replace(trim(coalesce(o.r ->> 'name', '')), '\s+', ' ', 'g') as nm,
           case when trim(coalesce(o.r ->> 'grade', '')) ~ '^(9|10|11|12)$' then trim(o.r ->> 'grade')::smallint end as gr
      from jsonb_array_elements(p_rows) with ordinality as o(r, n)
  ), judged as (
    select r.*,
           (r.email ~ '^[^@\s]+@[^@\s]+\.[^@\s.]+$' and length(r.email) <= 254) as email_ok,
           row_number() over (partition by r.email order by r.idx) as nth
      from raw r
  )
  select j.idx, j.email, j.nm, j.gr,
         case when length(j.nm) = 0 or length(j.nm) > 120 then 'name'
              when not j.email_ok then 'email'
              when j.gr is null then 'grade'
              when j.nth > 1 then 'duplicate'
              when exists (select 1 from public.people p where p.school_id = p_school and p.email = j.email) then 'exists'
              else 'new' end,
         j.email_ok and not (split_part(j.email, '@', 2) = any (s.student_domains))
    from judged j cross join public.schools s
   where s.id = p_school
   order by j.idx
$$;

-- ---------- preview and import ----------

create or replace function public.roster_import_preview(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; v jsonb;
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'no_rows'; end if;
  if jsonb_array_length(p_rows) > 3000 then raise exception 'too_many_rows'; end if;
  select jsonb_build_object(
           'new', count(*) filter (where verdict = 'new'),
           'exists', count(*) filter (where verdict = 'exists'),
           'off_domain', count(*) filter (where verdict = 'new' and off_domain),
           'rejected', coalesce(jsonb_agg(jsonb_build_object('row', idx, 'reason', verdict) order by idx)
                                  filter (where verdict not in ('new', 'exists')), '[]'))
    into v from public._roster_scan(v_me.school_id, p_rows);
  return v;
end $$;

-- The client names the batch, so a retry returns the stored result instead of adding twice. Rows that cannot be added
-- are skipped with a reason and never fatal; the result is {batch_id, applied, existing, off_domain, skipped:[{row, reason}]}.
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
    select * from public._roster_scan(v_me.school_id, p_rows)
  ), ins as (
    insert into public.people (school_id, email, full_name, role, status, grade)
    select v_me.school_id, r.email, r.full_name, 'student', 'active', r.grade from scan r where r.verdict = 'new'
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

-- Takes the batch back. Only a row that nobody has touched goes: a login (or a membership) on it, a signup, an hours
-- entry or any other row that points at it keeps it, and the result says how many stayed. An undone batch cannot be
-- undone twice.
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
       where p.id = v_pid and p.school_id = v_me.school_id and p.role = 'student' and p.auth_user_id is null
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

revoke all on function public._roster_scan(uuid, jsonb), public.roster_import_preview(jsonb),
  public.roster_import(uuid, jsonb), public.roster_import_undo(uuid) from public, anon, authenticated;
grant execute on function public.roster_import_preview(jsonb), public.roster_import(uuid, jsonb),
  public.roster_import_undo(uuid) to authenticated;
