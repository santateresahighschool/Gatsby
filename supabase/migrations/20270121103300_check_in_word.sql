-- Run lane (onb3 ask D): check-in without the QR. The adviser's screen shows a picture word for the shift (a fruit or a snack),
-- and a student who is on the shift taps it out of four pictures on their phone. The tap goes through the same _scan_core as
-- the kiosk and the poster code, so signup, window, double scan and check-out all behave the same. Additive only.

-- One word per shift, made when the adviser first opens it and replaced on request.
create table if not exists public.shift_check_words (
  shift_id uuid primary key references public.shifts (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  word text not null,
  rotated_at timestamptz not null default now()
);
alter table public.shift_check_words enable row level security;
revoke all on public.shift_check_words from anon, authenticated;

-- Wrong taps, so a phone cannot guess its way in.
create table if not exists public.check_word_misses (
  id bigint generated always as identity primary key,
  person_id uuid not null references public.people (id) on delete cascade,
  shift_id uuid not null references public.shifts (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists check_word_misses_recent on public.check_word_misses (person_id, shift_id, at);
alter table public.check_word_misses enable row level security;
revoke all on public.check_word_misses from anon, authenticated;

-- The sessions made this way say so.
do $$
declare d text; v text[];
begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conrelid = 'public.sessions'::regclass and conname = 'sessions_method_check';
  select array_agg(distinct x) into v from unnest(array_cat(
    coalesce((select array_agg(m[1]) from regexp_matches(coalesce(d, ''), '''([a-z_0-9]+)''::text', 'g') m), '{}'),
    array['word'])) x;
  alter table public.sessions drop constraint if exists sessions_method_check;
  execute 'alter table public.sessions add constraint sessions_method_check check (method = any (array['
    || (select string_agg(quote_literal(x), ', ' order by x) from unnest(v) x) || ']))';
end $$;

-- The pictures, kept in step with src/features/kiosk/check-words.ts by a test.
create or replace function public._check_words() returns text[]
language sql immutable set search_path = '' as $$
  select array['strawberry', 'blueberry', 'banana', 'pineapple', 'watermelon', 'cherry', 'lemon', 'grapes', 'peach', 'avocado',
               'carrot', 'broccoli', 'pizza', 'taco', 'donut', 'cookie', 'pretzel', 'popcorn', 'cupcake', 'waffle',
               'apple', 'pear', 'corn', 'burger']
$$;

-- May the caller run this shift's door? Admins, or a door grant that covers the event.
create or replace function public._can_door(p_shift public.shifts) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_shift.school_id = public.current_school_id() and (public.is_teacher() or public.can('door', p_shift.event_id))
$$;

-- The adviser's word for a shift: made on first ask, and replaced when rotate is true.
create or replace function public.shift_check_word(p_shift_id uuid, p_rotate boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare s public.shifts; w public.shift_check_words; v_pick text;
begin
  select * into s from public.shifts where id = p_shift_id;
  if not found or not public._can_door(s) then raise exception 'not_allowed'; end if;
  if s.cancelled_at is not null then raise exception 'shift_cancelled'; end if;
  select * into w from public.shift_check_words where shift_id = s.id for update;
  if found and not coalesce(p_rotate, false) then return w.word; end if;
  select x into v_pick from unnest(public._check_words()) x where x is distinct from w.word order by random() limit 1;
  insert into public.shift_check_words (shift_id, school_id, word) values (s.id, s.school_id, v_pick)
  on conflict (shift_id) do update set word = excluded.word, rotated_at = now();
  return v_pick;
end $$;

-- The four a student sees: the shift's word and three others, in an order that is the same for that student every time.
-- Nothing comes back unless the adviser has put a word up and the person is confirmed on the shift.
create or replace function public.check_in_choices(p_shift_id uuid) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare v_me public.people; w public.shift_check_words;
begin
  select * into v_me from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then return '{}'; end if;
  select * into w from public.shift_check_words where shift_id = p_shift_id and school_id = v_me.school_id;
  if not found then return '{}'; end if;
  -- A paused check-in (the kiosk's Pause) hides the pictures too.
  if exists (select 1 from public.shift_secrets ss where ss.shift_id = p_shift_id and ss.kiosk_paused_at is not null) then return '{}'; end if;
  if not exists (select 1 from public.signups g where g.shift_id = p_shift_id and g.person_id = v_me.id and g.state = 'active' and g.slot = 'confirmed') then
    return '{}';
  end if;
  return array(
    select x from (
      select w.word as x
      union all
      (select y from unnest(public._check_words()) y where y <> w.word order by md5(v_me.id::text || p_shift_id::text || y) limit 3)
    ) q order by md5(v_me.id::text || p_shift_id::text || w.rotated_at::text || x));
end $$;

-- Tap a word. Right: the usual check-in (or check-out, if already in). Wrong: counted, and two misses in ten minutes lock the phone out for the rest of that window.
create or replace function public.check_in_word(p_shift_id uuid, p_word text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me public.people; w public.shift_check_words; s public.shifts; v_miss integer; v_res jsonb;
begin
  select * into v_me from public.people where auth_user_id = auth.uid() and status = 'active';
  if not found then return public._err('not_allowed'); end if;
  select * into s from public.shifts where id = p_shift_id and school_id = v_me.school_id;
  if not found then return public._err('no_shift'); end if;
  select * into w from public.shift_check_words where shift_id = s.id;
  if not found then return public._err('no_word'); end if;
  if exists (select 1 from public.shift_secrets ss where ss.shift_id = s.id and ss.kiosk_paused_at is not null) then return public._err('paused'); end if;
  select count(*) into v_miss from public.check_word_misses where person_id = v_me.id and shift_id = s.id and at > now() - interval '10 minutes';
  if v_miss >= 2 then return public._err('rate_limited'); end if;
  if p_word is distinct from w.word then
    insert into public.check_word_misses (person_id, shift_id) values (v_me.id, s.id);
    return public._err('wrong_word', jsonb_build_object('left', greatest(0, 1 - v_miss)));
  end if;
  v_res := public._scan_core(v_me, public._room_of_shift(s.id), s.id, now(), 'word', null, null, false,
                             case when v_miss > 0 then array['word_guess'] else '{}'::text[] end);
  return v_res;
end $$;

-- Who is in so far, for the adviser's word screen: counts and the last three arrivals as "First L.".
create or replace function public.word_door_counts(p_shift_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = p_shift_id;
  if not found or not public._can_door(s) then raise exception 'not_allowed'; end if;
  return jsonb_build_object(
    'here', (select count(*) from public.sessions se where se.shift_id = s.id and se.checked_out_at is null),
    'out', (select count(*) from public.sessions se where se.shift_id = s.id and se.checked_out_at is not null),
    'expected', (select count(*) from public.signups g where g.shift_id = s.id and g.state = 'active' and g.slot = 'confirmed'),
    'recent', (select coalesce(jsonb_agg(q.n order by q.at desc), '[]'::jsonb) from (
                 select split_part(p.full_name, ' ', 1) || coalesce(' ' || nullif(left(split_part(p.full_name, ' ', 2), 1), '') || '.', '') as n, se.checked_in_at as at
                   from public.sessions se join public.people p on p.id = se.person_id
                  where se.shift_id = s.id order by se.checked_in_at desc limit 3) q));
end $$;

revoke all on function public._check_words(), public._can_door(public.shifts), public.shift_check_word(uuid, boolean),
  public.check_in_choices(uuid), public.check_in_word(uuid, text), public.word_door_counts(uuid) from public, anon, authenticated;
grant execute on function public.shift_check_word(uuid, boolean), public.check_in_choices(uuid), public.check_in_word(uuid, text), public.word_door_counts(uuid) to authenticated;
