-- Purchase requests (ADR 0040): the first slice of the student-body ledger. Someone with money authority asks to
-- spend from an account, an admin approves or denies it with a reason, and every request stays a row that is
-- decided and never edited or deleted: the only writes are the three RPCs below, and Undo is reopen.
-- Authority: an admin, or a person holding the new 'money' capability (the grant screen and the officer console follow).

alter table public.access_grants drop constraint if exists access_grants_capability_check;
alter table public.access_grants add constraint access_grants_capability_check
  check (capability in ('plan', 'review', 'door', 'message', 'people', 'grades', 'money'));

-- can() learns the capability; the body is otherwise the one in 20261221040000_access_grants.sql.
create or replace function public.can(p_cap text, p_event uuid default null) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_me public.people; e public.events;
begin
  select * into v_me from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then return false; end if;
  if p_cap not in ('plan', 'review', 'door', 'message', 'people', 'grades', 'money') then return false; end if;
  if v_me.is_admin and v_me.role = 'staff' then return true; end if;
  if v_me.role = 'student' and p_cap <> 'door' then return false; end if;

  if p_event is null then
    return exists (select 1 from public.access_grants g
                    where g.person_id = v_me.id and g.capability = p_cap and public._grant_live(g));
  end if;

  select * into e from public.events where id = p_event and school_id = v_me.school_id;
  if not found then return false; end if;
  return exists (
    select 1 from public.access_grants g
     where g.person_id = v_me.id and g.capability = p_cap and public._grant_covers(g, e)
       and (public._grant_live(g)
            or (p_cap = 'door' and exists (
                  select 1 from public.shifts s
                   where s.event_id = e.id and s.starts_at <= now() and s.ends_at > now()
                     and s.starts_at < least(coalesce(g.revoked_at, 'infinity'), coalesce(g.expires_at, 'infinity'))))));
end $$;

create table if not exists public.purchase_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  requested_by uuid not null references public.people (id),
  title text not null check (length(btrim(title)) between 1 and 120),
  amount_cents integer not null check (amount_cents > 0 and amount_cents <= 100000000),
  account text not null check (length(btrim(account)) between 1 and 60),
  note text check (length(note) <= 300),
  status text not null default 'requested' check (status in ('requested', 'approved', 'denied', 'withdrawn')),
  decided_by uuid references public.people (id),
  decided_at timestamptz,
  reason text check (length(reason) <= 300),
  created_at timestamptz not null default now(),
  check ((status in ('approved', 'denied')) = (decided_by is not null and decided_at is not null)),
  check (status <> 'denied' or reason is not null)
);
create index if not exists purchase_requests_school_newest on public.purchase_requests (school_id, created_at desc, id desc);
create index if not exists purchase_requests_requester on public.purchase_requests (requested_by, created_at desc);

alter table public.purchase_requests enable row level security;
drop policy if exists purchase_requests_read on public.purchase_requests;
create policy purchase_requests_read on public.purchase_requests for select to authenticated
  using (requested_by = (select public.current_person_id())
         or ((select public.is_admin()) and school_id = (select public.current_school_id())));
revoke all on public.purchase_requests from anon, authenticated;
grant select on public.purchase_requests to authenticated;

-- Files a request. p_id is the client's intent id, so a replay after a dropped network returns the same row.
create or replace function public.request_purchase(
  p_id uuid, p_title text, p_amount_cents integer, p_account text, p_note text default null)
returns public.purchase_requests
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; v_row public.purchase_requests;
begin
  select * into v_me from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found or not public.can('money') then raise exception 'not_allowed'; end if;
  if p_title is null or length(btrim(p_title)) not between 1 and 120 then raise exception 'bad_title'; end if;
  if p_amount_cents is null or p_amount_cents not between 1 and 100000000 then raise exception 'bad_amount'; end if;
  if p_account is null or length(btrim(p_account)) not between 1 and 60 then raise exception 'bad_account'; end if;

  insert into public.purchase_requests (id, school_id, requested_by, title, amount_cents, account, note)
  values (p_id, v_me.school_id, v_me.id, btrim(p_title), p_amount_cents, btrim(p_account),
          nullif(left(btrim(coalesce(p_note, '')), 300), ''))
  on conflict (id) do nothing;
  select * into v_row from public.purchase_requests where id = p_id and requested_by = v_me.id;
  if not found then raise exception 'purchase_not_found'; end if;
  return v_row;
end $$;

-- Approve, or deny with a reason, one request that is still waiting. Deciding the same way twice is a no-op,
-- so a retried write is safe; deciding the other way is refused.
create or replace function public.decide_purchase(p_id uuid, p_approve boolean, p_reason text default null)
returns public.purchase_requests
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; v_row public.purchase_requests; v_to text := case when p_approve then 'approved' else 'denied' end; v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 300), '');
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  select * into v_row from public.purchase_requests where id = p_id and school_id = v_me.school_id for update;
  if not found then raise exception 'purchase_not_found'; end if;
  if not p_approve and v_reason is null then raise exception 'reason_required'; end if;
  if v_row.status = v_to then return v_row; end if;
  if v_row.status <> 'requested' then raise exception 'already_decided'; end if;
  update public.purchase_requests
     set status = v_to,
         decided_by = v_me.id, decided_at = now(), reason = v_reason
   where id = p_id
  returning * into v_row;
  return v_row;
end $$;

-- The inverse of decide_purchase, used by Undo: a decided request goes back to waiting.
create or replace function public.reopen_purchase(p_id uuid)
returns public.purchase_requests
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; v_row public.purchase_requests;
begin
  select * into v_me from public.people where auth_user_id = auth.uid();
  if not public.is_admin() then raise exception 'not_an_admin'; end if;
  select * into v_row from public.purchase_requests where id = p_id and school_id = v_me.school_id for update;
  if not found then raise exception 'purchase_not_found'; end if;
  if v_row.status = 'requested' then return v_row; end if;
  if v_row.status = 'withdrawn' then raise exception 'not_reopenable'; end if;
  update public.purchase_requests
     set status = 'requested', decided_by = null, decided_at = null, reason = null
   where id = p_id
  returning * into v_row;
  return v_row;
end $$;

revoke all on function public.request_purchase(uuid, text, integer, text, text), public.decide_purchase(uuid, boolean, text),
  public.reopen_purchase(uuid) from public, anon, authenticated;
grant execute on function public.request_purchase(uuid, text, integer, text, text), public.decide_purchase(uuid, boolean, text),
  public.reopen_purchase(uuid) to authenticated;
