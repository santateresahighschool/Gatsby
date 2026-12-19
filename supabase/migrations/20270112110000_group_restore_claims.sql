-- Undo for the adviser's confirm or remove of a student's own group claim puts the claim back as it was: self-reported
-- and waiting. group_set_members with the flag flipped is not that inverse (it deletes a claim or confirms one).
-- Additive only. Raises not_a_teacher or group_not_found.
create or replace function public.group_restore_claims(p_group_id uuid, p_person_ids uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_school uuid := (select public.current_school_id()); v_n integer;
begin
  if not (select public.is_teacher()) then raise exception 'not_a_teacher'; end if;
  if not exists (select 1 from public.groups where id = p_group_id and school_id = v_school and archived_at is null) then raise exception 'group_not_found'; end if;
  insert into public.group_members (group_id, person_id, school_id, self_reported)
  select p_group_id, p.id, v_school, true from public.people p
   where p.school_id = v_school and p.id = any (p_person_ids) and p.role = 'student'
  on conflict (group_id, person_id) do update set self_reported = true, confirmed_at = null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke all on function public.group_restore_claims(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.group_restore_claims(uuid, uuid[]) to authenticated;
