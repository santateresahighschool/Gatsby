-- Database performance (audit): RLS helper calls evaluated once per statement instead of once per row,
-- school_id on signups and sessions so their policies stop joining shifts, the indexes the audit found
-- missing, and a canvas_resync that only touches assignments whose inputs changed.

-- ===================================================================== school_id on signups and sessions

alter table public.signups add column if not exists school_id uuid references public.schools (id);
alter table public.sessions add column if not exists school_id uuid references public.schools (id);

update public.signups g set school_id = s.school_id from public.shifts s where s.id = g.shift_id and g.school_id is null;
update public.sessions e set school_id = s.school_id from public.shifts s where s.id = e.shift_id and e.school_id is null;

alter table public.signups alter column school_id set not null;
alter table public.sessions alter column school_id set not null;

-- The shift decides the school, whatever the caller passes, so the copy cannot drift.
create or replace function public.set_school_from_shift() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select s.school_id into new.school_id from public.shifts s where s.id = new.shift_id;
  return new;
end $$;

drop trigger if exists signups_school on public.signups;
create trigger signups_school before insert or update of shift_id, school_id on public.signups
  for each row execute function public.set_school_from_shift();
drop trigger if exists sessions_school on public.sessions;
create trigger sessions_school before insert or update of shift_id, school_id on public.sessions
  for each row execute function public.set_school_from_shift();

revoke all on function public.set_school_from_shift() from public, anon, authenticated;

-- ===================================================================== indexes

create index if not exists signups_school on public.signups (school_id);
create index if not exists signups_shift on public.signups (shift_id);
create index if not exists sessions_school on public.sessions (school_id);
create index if not exists sessions_open on public.sessions (shift_id) where checked_out_at is null;
create index if not exists hours_requests_school on public.hours_requests (school_id);
create index if not exists hours_entries_school on public.hours_entries (school_id);
create index if not exists outbound_messages_signup on public.outbound_messages (signup_id) where signup_id is not null;

-- ===================================================================== policies

drop policy if exists signups_read on public.signups;
create policy signups_read on public.signups for select to authenticated
  using (person_id = (select public.current_person_id())
         or ((select public.is_teacher()) and school_id = (select public.current_school_id())));

drop policy if exists sessions_read on public.sessions;
create policy sessions_read on public.sessions for select to authenticated
  using (person_id = (select public.current_person_id())
         or ((select public.is_teacher()) and school_id = (select public.current_school_id())));

-- Every other policy: wrap each bare helper call as (select fn()) so Postgres evaluates it once per
-- statement. Reads the live definition, so it also covers policies other migrations added; a call that is
-- already wrapped (deparsed as "( SELECT fn() AS fn)") is left alone, which makes this safe to rerun.
do $$
declare
  r record; v_re constant text := '(?<!SELECT )\m(current_school_id|current_person_id|is_teacher|is_admin|is_console)\(\)';
  v_uid constant text := '(?<!SELECT )\mauth\.uid\(\)';
  v_q text; v_w text; v_sql text;
begin
  set local search_path = public, pg_temp;
  for r in select schemaname, tablename, policyname, qual, with_check from pg_policies where schemaname = 'public' loop
    v_q := regexp_replace(regexp_replace(r.qual, v_re, '(select public.\1())', 'g'), v_uid, '(select auth.uid())', 'g');
    v_w := regexp_replace(regexp_replace(r.with_check, v_re, '(select public.\1())', 'g'), v_uid, '(select auth.uid())', 'g');
    if v_q is distinct from r.qual or v_w is distinct from r.with_check then
      v_sql := format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
      if r.qual is not null then v_sql := v_sql || ' using (' || v_q || ')'; end if;
      if r.with_check is not null then v_sql := v_sql || ' with check (' || v_w || ')'; end if;
      execute v_sql;
    end if;
  end loop;
end $$;

-- ===================================================================== canvas_resync

alter table public.canvas_assignments add column if not exists synced_fingerprint text;

-- Everything a push is computed from: the roster with its hours, the curve's target, the overrides and the
-- assignment's own settings. Time-dependent inputs (an entry becoming effective, a shift ending) change the
-- roster rows, so they change the fingerprint too.
create or replace function public._canvas_fingerprint(p_assignment uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare a public.canvas_assignments; st record;
begin
  select * into a from public.canvas_assignments where id = p_assignment;
  if not found then return null; end if;
  select * into st from public._curve_state(p_assignment);
  return md5(concat_ws('|',
    (select coalesce(string_agg(r::text, ',' order by r.person_id), '') from public._curve_roster(p_assignment) r),
    st.target::text, st.source,
    (select coalesce(string_agg(o.person_id::text || o.kind || coalesce(o.score::text, ''), ',' order by o.person_id), '')
       from public.canvas_overrides o where o.assignment_id = p_assignment),
    (select to_jsonb(t)::text from public.terms t where t.id = a.term_id),
    (to_jsonb(a) - 'synced_fingerprint')::text));
end $$;

-- Hourly: freeze at term end (once; a manual unfreeze is never undone), then refresh the current term's
-- assignments whose inputs changed since the last pass, or that still hold a failed push to retry.
create or replace function public.canvas_resync() returns integer
language plpgsql security definer set search_path = '' as $$
declare a record; v_n integer := 0; v_fp text;
begin
  for a in select id from public.canvas_assignments where due_at <= now() and frozen_at is null and freeze_reason is null loop
    perform public._freeze_curve(a.id, 'term end');
  end loop;
  for a in select id, synced_fingerprint from public.canvas_assignments ca where ca.term_id = public.term_for(ca.school_id) loop
    v_fp := public._canvas_fingerprint(a.id);
    if v_fp is distinct from a.synced_fingerprint
       or exists (select 1 from public.canvas_pushes cp where cp.assignment_id = a.id and cp.status = 'failed') then
      perform public._canvas_enqueue_term(a.id, false);
      update public.canvas_assignments set synced_fingerprint = v_fp where id = a.id;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke all on function public._canvas_fingerprint(uuid) from public, anon, authenticated;
