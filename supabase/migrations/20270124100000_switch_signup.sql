-- One-tap Switch on a shift that clashes with one the student holds: drop the clashing signup and take the new shift in one transaction.
-- The overlap guard forbids holding both, so the new signup cannot go first; instead any failure (full, closed, grade) rolls the drop back,
-- and the student is never left with neither. Undo is the same call the other way round (p_allow_waitlist restores a waitlist place).

create or replace function public.switch_signup(p_drop_signup_id uuid, p_shift_id uuid, p_request_id uuid default gen_random_uuid(), p_allow_waitlist boolean default false)
returns public.signups
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.people;
  v_row public.signups;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role not in ('student', 'staff') or v_p.status <> 'active' then raise exception 'not_a_student'; end if;

  -- A repeated request id answers with the signup it already made, without dropping anything again.
  select * into v_row from public.signups where person_id = v_p.id and request_id = p_request_id;
  if found then return v_row; end if;

  perform public.cancel_signup(p_drop_signup_id);
  v_row := public.sign_up(p_shift_id, p_request_id);
  if v_row.slot <> 'confirmed' and not p_allow_waitlist then raise exception 'shift_full'; end if;
  return v_row;
end $$;

revoke all on function public.switch_signup(uuid, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.switch_signup(uuid, uuid, uuid, boolean) to authenticated;
