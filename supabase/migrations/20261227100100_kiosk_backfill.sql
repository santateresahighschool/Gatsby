-- One-time repair for the old close_stale_sessions, which closed forgotten check-outs at the shift's end and so
-- paid a full shift to someone who left after ten minutes. Sessions it closed and a teacher has not reviewed yet
-- are closed at the check-in instant instead (zero credit until someone resolves them). Reviewed ones stay.
update public.sessions se
   set checked_out_at = se.checked_in_at
  from public.shifts s, public.signups g
 where s.id = se.shift_id and g.id = se.signup_id
   and se.auto_closed and se.checked_out_at = s.ends_at and se.checked_out_at > se.checked_in_at
   and g.review_status = 'pending'
   and not exists (select 1 from public.hours_entries h where h.signup_id = g.id and h.voided_at is null);
