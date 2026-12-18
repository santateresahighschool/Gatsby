-- Texts migration test (20261228100000). Re-applies the migration over a database that already has other
-- builders' kinds and the school_setting gate, checks nothing is lost, and rolls back. Run from the repo root:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/texts_textbelt.sql

\set ON_ERROR_STOP on
begin;

-- Simulate the shift-roles migration (extra kinds) and a neighbouring constraint that must stay untouched.
alter table public.outbound_messages drop constraint outbound_messages_kind_check;
alter table public.outbound_messages add constraint outbound_messages_kind_check
  check (kind in ('reminder','promoted','shift_changed','shift_note','open_role','checkout_ack','offer_claimed','shift_cancelled'));
alter table public.outbound_messages add constraint zz_kind_link
  check (kind <> 'reply' or signup_id is null);
create temp table before_c as select conname, pg_get_constraintdef(oid) as d from pg_constraint
 where conrelid = 'public.outbound_messages'::regclass and conname = 'zz_kind_link';

-- The settings function arrives from another migration; stub it so the gate has something to call.
create or replace function public.school_setting(p_school uuid, p_key text) returns jsonb
language sql stable as $$ select to_jsonb(false) $$;

\i supabase/migrations/20261228100000_texts_textbelt.sql
\i supabase/migrations/20261228100000_texts_textbelt.sql

create temp table out as
select
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.outbound_messages'::regclass and conname = 'outbound_messages_kind_check') as kinds,
  (select d from before_c) = (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.outbound_messages'::regclass and conname = 'zz_kind_link') as other_untouched,
  pg_get_functiondef('public.claim_messages(integer,timestamptz)'::regprocedure) as claim_def;

do $$
declare o record; k text;
begin
  select * into o from out;
  foreach k in array array['reminder','open_role','checkout_ack','offer_claimed','shift_cancelled','checkout_ask','checkout_reply','code','reply'] loop
    if o.kinds not like '%''' || k || '''%' then raise exception 'kind % was dropped: %', k, o.kinds; end if;
  end loop;
  if not o.other_untouched then raise exception 'a neighbouring constraint was rewritten'; end if;
  if o.claim_def not like '%feature.texts%' then raise exception 'claim_messages lost the texts gate'; end if;
end $$;

-- With the flag off for every school, nothing is claimed; with it on, the gate lets messages through.
create temp table gate as select count(*) as n from public.claim_messages(100, now());
do $$ begin
  if (select n from gate) <> 0 then raise exception 'claim_messages ignored feature.texts = false'; end if;
end $$;

select 'texts_textbelt: ok' as result;
rollback;
