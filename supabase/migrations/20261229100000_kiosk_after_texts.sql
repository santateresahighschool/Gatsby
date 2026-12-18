-- Redefinitions that must sort after 20261228100000_texts_textbelt.sql, so a fresh reset and the live
-- database (which has textbelt applied before kiosk) end up with the same function bodies.

-- A teacher accepting the person's own leave time settles any pending checkout text proposal for it.
create or replace function public.accept_leave_time(p_session_id uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; se public.sessions;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select se2.* into se from public.sessions se2 join public.shifts s on s.id = se2.shift_id
   where se2.id = p_session_id and s.school_id = v_t.school_id;
  if not found then raise exception 'session_not_found'; end if;
  if se.claimed_out_at is null or not se.auto_closed then raise exception 'no_leave_time'; end if;
  -- Re-checked on write: a proposal applied meanwhile has already closed the session, and that answer stands.
  update public.sessions set checked_out_at = claimed_out_at, auto_closed = false
   where id = se.id and auto_closed and claimed_out_at is not null;
  if not found then raise exception 'no_leave_time'; end if;
  update public.checkout_proposals set status = 'dismissed', decided_by = v_t.id, decided_at = now()
   where session_id = se.id and status = 'pending';
  return public._credit_signup(se.signup_id, v_t.id);
end $$;

-- Applying a proposal never rewrites a session that has meanwhile been closed for real.
create or replace function public.decide_checkout_proposal(p_id uuid, p_apply boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; cp public.checkout_proposals;
begin
  select * into v_t from public.people where auth_user_id = auth.uid();
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  update public.checkout_proposals set status = case when p_apply then 'applied' else 'dismissed' end,
         decided_by = v_t.id, decided_at = now()
   where id = p_id and school_id = v_t.school_id and status = 'pending' returning * into cp;
  if not found then raise exception 'proposal_not_found'; end if;
  if p_apply then
    update public.sessions set checked_out_at = cp.leave_at, auto_closed = false
     where id = cp.session_id and (auto_closed or checked_out_at is null);
  end if;
  update public.sessions set attention_cleared_at = now(), attention_cleared_by = v_t.id
   where id = cp.session_id and attention_cleared_at is null;
end $$;
