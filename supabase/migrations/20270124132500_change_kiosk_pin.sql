-- Change the kiosk PIN from Settings: the adviser proves they know the old PIN. Resetting without the old PIN is
-- set_kiosk_pin itself (any adviser of the school may call it), so only the change door is new. Both end every
-- unlocked kiosk, because set_kiosk_pin clears their unlock.

create or replace function public.change_kiosk_pin(p_old text, p_new text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hash text;
begin
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select pin_hash into v_hash from public.kiosk_secrets where school_id = public.current_school_id();
  if v_hash is null then raise exception 'no_pin'; end if;
  if p_old is null or extensions.crypt(p_old, v_hash) <> v_hash then raise exception 'wrong_pin'; end if;
  return public.set_kiosk_pin(p_new);
end $$;

revoke execute on function public.change_kiosk_pin(text, text) from public, anon;
grant execute on function public.change_kiosk_pin(text, text) to authenticated;
