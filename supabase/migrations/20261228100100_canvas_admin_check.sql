-- 20261223100000 gated preview_canvas_batch and confirm_canvas_batch on role = 'teacher', a role 0021 removed, so no one could
-- preview or confirm a Canvas push. Same bodies, with the check every other teacher gate uses: an active admin on staff.
CREATE OR REPLACE FUNCTION public.preview_canvas_batch(p_teacher uuid, p_batch uuid, p_assignment uuid, p_canvas jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_t public.people; a public.canvas_assignments; tm public.terms; st record; b public.canvas_push_batches;
  r record; sc record; pu public.canvas_pushes; ov public.canvas_overrides; cv jsonb;
  v_items jsonb := '{}'; v_before jsonb := '{}'; v_counts jsonb; v_unl jsonb;
  v_score numeric; v_ex boolean; v_cs numeric; v_cx boolean; v_grp text; v_pt numeric; v_drop boolean;
  v_g text;
begin
  select * into v_t from public.people where id = p_teacher and role = 'staff' and is_admin and status = 'active';
  if not found then raise exception 'not_a_teacher'; end if;
  select * into b from public.canvas_push_batches where id = p_batch;
  if found then
    if b.school_id <> v_t.school_id or b.assignment_id <> p_assignment then raise exception 'batch_id_in_use'; end if;
    return public._canvas_batch_view(p_batch);
  end if;
  select * into a from public.canvas_assignments where id = p_assignment and school_id = v_t.school_id;
  if not found then raise exception 'assignment_not_found'; end if;
  if a.status <> 'created' then raise exception 'assignment_not_created'; end if;
  select * into tm from public.terms where id = a.term_id;
  select * into st from public._curve_state(p_assignment);
  v_counts := '{"up":0,"down":0,"new":0,"drift":0,"unchanged":0,"unlinked":0,"left":0,"target_down":0}';

  for r in select * from public._curve_roster(p_assignment) loop
    select * into sc from public._curve_score(r.person_id, p_assignment);
    v_score := sc.score; v_ex := sc.excused; v_pt := sc.personal_target;
    select * into pu from public.canvas_pushes where assignment_id = p_assignment and person_id = r.person_id;
    cv := null;
    if r.linked and not r.left_course then
      select e into cv from jsonb_array_elements(p_canvas) e where (e ->> 'canvas_user_id')::bigint = r.canvas_user_id limit 1;
    end if;
    v_cs := (cv ->> 'score')::numeric; v_cx := coalesce((cv ->> 'excused')::boolean, false);
    v_drop := false;
    if not r.linked then
      if r.hours <= 0 and r.pending_hours <= 0 then continue; end if;
      v_grp := 'unlinked';
    elsif r.left_course or cv is null then
      v_grp := 'left';
    else
      v_before := v_before || jsonb_build_object(r.person_id::text,
        jsonb_build_object('cu', r.canvas_user_id, 'score', v_cs, 'excused', v_cx));
      if v_score is not distinct from v_cs and v_ex = v_cx then v_grp := 'unchanged';
      elsif v_cs is distinct from pu.last_sent_score or v_cx is distinct from coalesce(pu.last_sent_excused, false) then v_grp := 'drift';
      elsif v_cs is null then v_grp := 'new';
      elsif v_score is null or v_score < v_cs then
        v_grp := 'down';
        v_drop := pu.last_sent_hours is not null and r.hours >= pu.last_sent_hours;
      else v_grp := 'up';
      end if;
    end if;
    v_counts := jsonb_set(v_counts, array[v_grp], to_jsonb((v_counts ->> v_grp)::integer + 1));
    if v_drop then v_counts := jsonb_set(v_counts, '{target_down}', to_jsonb((v_counts ->> 'target_down')::integer + 1)); end if;
    v_items := v_items || jsonb_build_object(r.person_id::text, jsonb_build_object(
      'cu', r.canvas_user_id, 'grp', v_grp, 'include', v_grp in ('up', 'down', 'new'),
      'hours', r.hours, 'shift_hours', r.shift_hours, 'grant_hours', r.grant_hours, 'pending_hours', r.pending_hours,
      'score', v_score, 'excused', v_ex, 'canvas_score', v_cs, 'canvas_excused', v_cx,
      'last_sent_score', pu.last_sent_score, 'personal_target', case when v_pt <> st.target then v_pt end,
      'override', sc.override_kind, 'target_drop', v_drop));
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('canvas_user_id', e -> 'canvas_user_id', 'score', e -> 'score', 'excused', e -> 'excused')), '[]')
    into v_unl from jsonb_array_elements(p_canvas) e
   where not exists (select 1 from public.canvas_links cl where cl.school_id = a.school_id
                       and cl.canvas_user_id = (e ->> 'canvas_user_id')::bigint);

  insert into public.canvas_push_batches (id, school_id, assignment_id, created_by, target_hours, target_state, before, items, counts, unlinked)
  values (p_batch, a.school_id, a.id, v_t.id, st.target,
    jsonb_build_object('source', st.source, 'median', st.live_median, 'members', st.members, 'elapsed', round(st.elapsed, 3)),
    v_before, v_items, v_counts, v_unl);
  return public._canvas_batch_view(p_batch);
end $function$;

CREATE OR REPLACE FUNCTION public.confirm_canvas_batch(p_teacher uuid, p_batch uuid, p_current jsonb, p_persons uuid[] DEFAULT NULL::uuid[])
 RETURNS canvas_push_batches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_t public.people; b public.canvas_push_batches; a public.canvas_assignments;
  v_sel uuid[]; v_p uuid; it jsonb; cur jsonb; v_items jsonb;
begin
  select * into v_t from public.people where id = p_teacher and role = 'staff' and is_admin and status = 'active';
  if not found then raise exception 'not_a_teacher'; end if;
  select * into b from public.canvas_push_batches where id = p_batch and school_id = v_t.school_id for update;
  if not found then raise exception 'batch_not_found'; end if;
  if b.status in ('sending', 'done') then return b; end if;
  if b.status <> 'previewed' then raise exception 'batch_not_previewed'; end if;
  if now() - b.created_at > interval '10 minutes' then raise exception 'preview_stale'; end if;
  select * into a from public.canvas_assignments where id = b.assignment_id;
  if a.status <> 'created' then raise exception 'assignment_not_created'; end if;
  if exists (select 1 from public.canvas_push_batches x where x.assignment_id = b.assignment_id and x.status = 'sending') then
    raise exception 'batch_in_flight';
  end if;

  v_sel := coalesce(p_persons, (select array_agg(i.key::uuid) from jsonb_each(b.items) i
                                 where i.value ->> 'grp' in ('up', 'down', 'new')));
  if v_sel is null or cardinality(v_sel) = 0 then raise exception 'nothing_to_push'; end if;
  foreach v_p in array v_sel loop
    it := b.items -> v_p::text;
    if it is null or it ->> 'grp' not in ('up', 'down', 'new', 'drift') then raise exception 'not_pushable'; end if;
    select e into cur from jsonb_array_elements(p_current) e where (e ->> 'canvas_user_id')::bigint = (it ->> 'cu')::bigint limit 1;
    if cur is null or (cur ->> 'score')::numeric is distinct from (b.before -> v_p::text ->> 'score')::numeric
       or coalesce((cur ->> 'excused')::boolean, false) is distinct from (b.before -> v_p::text ->> 'excused')::boolean then
      raise exception 'canvas_changed';
    end if;
  end loop;

  foreach v_p in array v_sel loop
    it := b.items -> v_p::text;
    insert into public.canvas_pushes (school_id, assignment_id, person_id, hours, score, excused, status, batch_id, send_score, send_excused)
    values (b.school_id, b.assignment_id, v_p, (it ->> 'hours')::numeric, coalesce((it ->> 'score')::numeric, 0),
            (it ->> 'excused')::boolean, 'queued', b.id, (it ->> 'score')::numeric, (it ->> 'excused')::boolean)
    on conflict (assignment_id, person_id) do update
      set hours = excluded.hours, score = excluded.score, excused = excluded.excused, status = 'queued', batch_id = b.id,
          send_score = excluded.send_score, send_excused = excluded.send_excused, attempts = 0, error = null,
          queued_at = now(), updated_at = now();
  end loop;

  select jsonb_object_agg(i.key, jsonb_set(i.value, '{include}', to_jsonb(i.key::uuid = any (v_sel)))) into v_items
    from jsonb_each(b.items) i;
  update public.canvas_push_batches
     set status = 'sending', items = v_items, confirmed_at = clock_timestamp(), send_after = public._send_after(b.school_id),
         counts = counts || jsonb_build_object('pushed', cardinality(v_sel))
   where id = b.id returning * into b;
  return b;
end $function$;

