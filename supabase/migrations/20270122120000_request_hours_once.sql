-- "Request hours" lands once. The phone sends one request id per request; when the answer is lost and the student sends again,
-- the same id returns the row already filed instead of filing a second one for the teacher to review.
-- Additive: a nullable column, a partial unique index, and a three-argument request_hours beside the old two-argument one.

alter table public.hours_requests add column if not exists client_request_id uuid;
create unique index if not exists hours_requests_person_client_request
  on public.hours_requests (person_id, client_request_id) where client_request_id is not null;

create or replace function public.request_hours(p_hours numeric, p_description text, p_request_id uuid) returns public.hours_requests
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_row public.hours_requests;
begin
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  select * into v_row from public.hours_requests where person_id = v_p.id and client_request_id = p_request_id;
  if found then return v_row; end if;
  begin
    insert into public.hours_requests (school_id, person_id, hours, description, client_request_id)
    values (v_p.school_id, v_p.id, p_hours, p_description, p_request_id) returning * into v_row;
  exception when unique_violation then
    select * into v_row from public.hours_requests where person_id = v_p.id and client_request_id = p_request_id;
  end;
  return v_row;
end $$;
revoke all on function public.request_hours(numeric, text, uuid) from public, anon, authenticated;
grant execute on function public.request_hours(numeric, text, uuid) to authenticated;
