-- Web push reminders (ADR 0017). A student's browser subscription is theirs alone;
-- the sender runs on the server with the service role and records each reminder
-- it claims so one signup never gets the same reminder twice.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index push_subscriptions_person on public.push_subscriptions (person_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

create policy push_subscriptions_read on public.push_subscriptions for select to authenticated
  using (person_id = public.current_person_id());
create policy push_subscriptions_insert on public.push_subscriptions for insert to authenticated
  with check (person_id = public.current_person_id());
create policy push_subscriptions_delete on public.push_subscriptions for delete to authenticated
  using (person_id = public.current_person_id());

-- One row per reminder claimed. The primary key is the exactly-once guarantee.
create table public.reminder_sends (
  signup_id uuid not null references public.signups (id) on delete cascade,
  kind text not null check (kind in ('24h', '2h')),
  sent_at timestamptz not null default now(),
  primary key (signup_id, kind)
);
alter table public.reminder_sends enable row level security;
revoke all on public.reminder_sends from anon, authenticated;
grant all on public.reminder_sends to service_role;

-- Hourly nudge to the Next.js sender. The URL and secret live in Vault, never in git:
--   select vault.create_secret('https://<site>/api/reminders/send', 'reminders_url');
--   select vault.create_secret('<CRON_SECRET>', 'cron_secret');
-- Until both exist the function does nothing.
create extension if not exists pg_net with schema extensions;

create function public.send_reminders() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_secret text;
  v_id bigint;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'reminders_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then return null; end if;
  select net.http_post(
    url := v_url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  ) into v_id;
  return v_id;
end $$;
revoke all on function public.send_reminders() from public, anon, authenticated;

select cron.schedule('send-reminders', '0 * * * *', 'select public.send_reminders()');
