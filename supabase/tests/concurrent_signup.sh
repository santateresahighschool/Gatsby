#!/usr/bin/env bash
# Concurrent sign-up test against the live project (ADR 0004: capacity is enforced by Postgres).
#
# Creates a temporary committed school with 60 students and one shift (capacity 10), then
# fires N sign_up calls from N separate connections at the same instant and checks the result:
# exactly capacity confirmed, the rest waitlisted, counts maintained, no duplicate seq.
# Everything it creates is deleted on exit, and leftovers are verified to be zero.
#
# Needs SUPABASE_DB_PASSWORD and SUPABASE_PROJECT_REF, taken from the environment or from the
# nearest .env.local above this script. Nothing secret is hardcoded or printed.
#
#   supabase/tests/concurrent_signup.sh            # 50 parallel students
#   CONC_N=30 supabase/tests/concurrent_signup.sh  # override parallelism
#
# If the project refuses that many connections (max_connections is 60), it retries clean with
# 40, 30, 20 and 10 and says how many actually ran in parallel.

set -u
set -o pipefail

T0=$(date +%s)
CAPACITY=10
TOTAL_STUDENTS=60
WANT_N=${CONC_N:-50}

# ---- config: env, else nearest .env.local above this script ----
here=$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)
if [ -z "${SUPABASE_DB_PASSWORD:-}" ] || [ -z "${SUPABASE_PROJECT_REF:-}" ]; then
  d=$here
  while [ "$d" != "/" ]; do
    if [ -f "$d/.env.local" ]; then
      set -a; . "$d/.env.local"; set +a
      break
    fi
    d=$(dirname "$d")
  done
fi
if [ -z "${SUPABASE_DB_PASSWORD:-}" ] || [ -z "${SUPABASE_PROJECT_REF:-}" ]; then
  echo "FAIL: SUPABASE_DB_PASSWORD and SUPABASE_PROJECT_REF are not set and no .env.local was found" >&2
  exit 2
fi
export PGPASSWORD=$SUPABASE_DB_PASSWORD
CONN="host=db.${SUPABASE_PROJECT_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=require connect_timeout=10"

EPOCH=$(date +%s)
SLUG="conctest-$EPOCH"
EMAIL_TAG="-$EPOCH@pilot-test.invalid"
LOCK_KEY=$EPOCH
APP="conctest-$EPOCH"
WORK=$(mktemp -d "${TMPDIR:-/tmp}/conctest.XXXXXX")

# Admin psql: quiet, unaligned, stop on first error.
adm() { psql "$CONN" -X -q -At -v ON_ERROR_STOP=1 "$@"; }

CHILD_PIDS=""
HOLDER_PID=""
RESULT="FAIL"
RAN_PARALLEL=0

kill_children() {
  local p
  for p in $CHILD_PIDS; do kill "$p" 2>/dev/null; done
  for p in $CHILD_PIDS; do wait "$p" 2>/dev/null; done
  CHILD_PIDS=""
}

release_holder() {
  adm -c "select pg_terminate_backend(pid) from pg_stat_activity where application_name = '$APP-holder'" >/dev/null 2>&1
  if [ -n "$HOLDER_PID" ]; then wait "$HOLDER_PID" 2>/dev/null; HOLDER_PID=""; fi
}

cleanup_sql() {
  cat <<SQL
begin;
create temp table c_school on commit drop as select id from public.schools where slug = '$SLUG';
delete from public.outbound_messages where school_id in (select id from c_school);
delete from public.sessions where signup_id in (
  select g.id from public.signups g join public.shifts s on s.id = g.shift_id
   where s.school_id in (select id from c_school));
delete from public.signups where shift_id in (select id from public.shifts where school_id in (select id from c_school));
delete from public.shifts where school_id in (select id from c_school);
delete from public.events where school_id in (select id from c_school);
delete from public.people where school_id in (select id from c_school);
delete from auth.users where email like 'conctest%$EMAIL_TAG';
delete from public.schools where id in (select id from c_school);
commit;
SQL
}

leftovers() {
  adm -c "select
    (select count(*) from public.schools where slug = '$SLUG')
  + (select count(*) from auth.users where email like 'conctest%$EMAIL_TAG')
  + (select count(*) from public.people where email like 'conctest%$EMAIL_TAG')
  + (select count(*) from public.signups g join public.people p on p.id = g.person_id where p.email like 'conctest%$EMAIL_TAG')"
}

on_exit() {
  local rc=$?
  trap - EXIT
  kill_children
  release_holder
  local left="?" tries=0
  while [ $tries -lt 3 ]; do
    cleanup_sql | adm -f - >/dev/null 2>"$WORK/cleanup.err"
    left=$(leftovers 2>/dev/null || echo "?")
    [ "$left" = "0" ] && break
    tries=$((tries + 1)); sleep 2
  done
  if [ "$left" = "0" ]; then
    echo "cleanup: verified, 0 leftovers (school, auth users, people, signups)"
  else
    echo "cleanup: FAILED, leftovers=$left (slug $SLUG, emails conctest%$EMAIL_TAG)"
    sed 's/^/  /' "$WORK/cleanup.err" 2>/dev/null | head -5
    RESULT="FAIL"
  fi
  rm -rf "$WORK"
  echo "runtime: $(( $(date +%s) - T0 ))s, parallel sessions: $RAN_PARALLEL"
  echo "$RESULT"
  if [ "$RESULT" = "PASS" ] && [ $rc -eq 0 ]; then exit 0; fi
  exit 1
}
trap on_exit EXIT
trap 'exit 130' INT TERM

fail() { echo "FAIL: $*" >&2; RESULT="FAIL"; exit 1; }

# ---- 1. setup: a committed temporary school, 60 students, one event, one shift ----
adm -v slug="$SLUG" -v tag="$EMAIL_TAG" -v total="$TOTAL_STUDENTS" -v cap="$CAPACITY" -f - >"$WORK/setup.out" <<'SQL' || fail "setup"
begin;
insert into public.schools (slug, name, timezone) values (:'slug', 'Concurrency test', 'America/Los_Angeles')
  returning id as sch \gset
insert into public.events (school_id, title) values (:'sch', 'Concurrency test event')
  returning id as ev \gset
insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (:'ev', :'sch', now() + interval '7 days', now() + interval '7 days 2 hours', :cap)
  returning id as sh \gset
create temp table u on commit drop as
  select gen_random_uuid() as id, n from generate_series(1, :total) n;
insert into auth.users (id, aud, role, email)
  select id, 'authenticated', 'authenticated', 'conctest' || lpad(n::text, 3, '0') || :'tag' from u;
insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  select :'sch', id, 'conctest' || lpad(n::text, 3, '0') || :'tag', 'Conc Student ' || n, 'student', 'active', 10 from u;
commit;
select 'SHIFT|' || :'sh';
select 'STUDENT|' || auth_user_id from public.people where school_id = :'sch' order by email;
SQL
SHIFT=$(sed -n 's/^SHIFT|//p' "$WORK/setup.out")
sed -n 's/^STUDENT|//p' "$WORK/setup.out" >"$WORK/students.txt"
[ -n "$SHIFT" ] || fail "no shift id from setup"
[ "$(wc -l <"$WORK/students.txt" | tr -d ' ')" = "$TOTAL_STUDENTS" ] || fail "expected $TOTAL_STUDENTS students"
echo "setup: school $SLUG, shift capacity $CAPACITY, $TOTAL_STUDENTS students"

# ---- 2. fire N sessions at once ----
# One launcher session holds an exclusive advisory lock. Every student session connects, takes
# its role, and then blocks asking for the same lock (shared). Dropping the holder releases all
# of them in the same instant, and each immediately calls sign_up.
purge_shift_signups() {
  adm -c "delete from public.signups where shift_id = '$SHIFT'" >/dev/null
}

run_attempt() {
  local n=$1 i auth waiting alive deadline
  CHILD_PIDS=""
  rm -f "$WORK"/child.*.out

  PGAPPNAME="$APP-holder" psql "$CONN" -X -q -At -c "select pg_advisory_lock($LOCK_KEY); select pg_sleep(600)" >/dev/null 2>&1 &
  HOLDER_PID=$!
  deadline=$(( $(date +%s) + 20 ))
  until [ "$(adm -c "select count(*) from pg_stat_activity where application_name = '$APP-holder' and wait_event = 'PgSleep'")" = "1" ]; do
    [ "$(date +%s)" -lt "$deadline" ] || { echo "holder never took the lock"; return 2; }
    sleep 0.3
  done

  i=0
  while [ $i -lt "$n" ]; do
    i=$((i + 1))
    auth=$(sed -n "${i}p" "$WORK/students.txt")
    (
      export PGAPPNAME="$APP-child"
      exec psql "$CONN" -X -q -At -v ON_ERROR_STOP=1 -v auth="$auth" -v shift="$SHIFT" -v key="$LOCK_KEY" \
        -f - >"$WORK/child.$i.out" 2>&1 <<'SQL'
select set_config('request.jwt.claims', json_build_object('sub', :'auth', 'role', 'authenticated')::text, false) \gset
set role authenticated;
select pg_advisory_lock_shared(:key) \gset
select 'SLOT|' || slot || '|' || seq from public.sign_up(:'shift'::uuid);
SQL
    ) &
    CHILD_PIDS="$CHILD_PIDS $!"
  done

  # Wait until every child is parked on the lock, or has died (connection refused).
  deadline=$(( $(date +%s) + 60 ))
  while :; do
    waiting=$(adm -c "select count(*) from pg_stat_activity where application_name = '$APP-child' and wait_event_type = 'Lock' and wait_event = 'advisory'" 2>/dev/null || echo 0)
    alive=0
    for p in $CHILD_PIDS; do kill -0 "$p" 2>/dev/null && alive=$((alive + 1)); done
    [ "$alive" -lt "$n" ] && { echo "connect: $((n - alive)) of $n sessions failed to connect"; return 1; }
    [ "$waiting" -ge "$n" ] && break
    [ "$(date +%s)" -lt "$deadline" ] || { echo "connect: timeout, only $waiting of $n parked"; return 1; }
    sleep 0.3
  done
  RAN_PARALLEL=$n

  local t_go
  t_go=$(date +%s)
  release_holder
  local p bad=0
  for p in $CHILD_PIDS; do wait "$p" 2>/dev/null || bad=$((bad + 1)); done
  CHILD_PIDS=""
  echo "fired: $n sessions released together, $bad failed, $(( $(date +%s) - t_go ))s to finish"
  return 0
}

attempt_list="$WANT_N"
for cand in 40 30 20 10; do
  [ "$cand" -lt "$WANT_N" ] && attempt_list="$attempt_list $cand"
done

N=0
for cand in $attempt_list; do
  [ "$cand" -le "$TOTAL_STUDENTS" ] || continue
  echo "attempt: $cand parallel sessions"
  if run_attempt "$cand"; then
    N=$cand
    break
  fi
  kill_children
  release_holder
  purge_shift_signups
  RAN_PARALLEL=0
  sleep 2
done
[ "$N" -gt 0 ] || fail "could not open any parallel batch (tried: $attempt_list)"

# ---- 3. assertions ----
errs=0
check() { # description, expected, actual
  if [ "$2" = "$3" ]; then echo "ok   $1 ($3)"; else echo "FAIL $1: expected $2, got $3"; errs=$((errs + 1)); fi
}

want_conf=$(( N < CAPACITY ? N : CAPACITY ))
want_wait=$(( N - want_conf ))

child_ok=$(cat "$WORK"/child.*.out | grep -c '^SLOT|' || true)
child_conf=$(cat "$WORK"/child.*.out | grep -c '^SLOT|confirmed|' || true)
child_wait=$(cat "$WORK"/child.*.out | grep -c '^SLOT|waitlist|' || true)
child_err=$(cat "$WORK"/child.*.out | grep -ci 'error' || true)
check "sessions that got a result back" "$N" "$child_ok"
check "sessions that errored" "0" "$child_err"
check "answers saying confirmed" "$want_conf" "$child_conf"
check "answers saying waitlist" "$want_wait" "$child_wait"

row=$(adm -F ' ' -c "
  select
    (select count(*) from public.signups where shift_id = '$SHIFT' and state = 'active' and slot = 'confirmed'),
    (select count(*) from public.signups where shift_id = '$SHIFT' and state = 'active' and slot = 'waitlist'),
    (select confirmed_count from public.shifts where id = '$SHIFT'),
    (select waitlist_count from public.shifts where id = '$SHIFT'),
    (select count(*) - count(distinct seq) from public.signups where shift_id = '$SHIFT'),
    (select count(distinct person_id) from public.signups where shift_id = '$SHIFT'),
    (select coalesce(max(seq) filter (where slot = 'confirmed') < min(seq) filter (where slot = 'waitlist'), true)
       from public.signups where shift_id = '$SHIFT'),
    (select count(*) from public.signups g where g.shift_id = '$SHIFT' and g.slot = 'waitlist'
        and g.promoted_at is not null)")
set -- $row
check "confirmed signups in the table" "$want_conf" "$1"
check "waitlist signups in the table" "$want_wait" "$2"
check "shifts.confirmed_count" "$want_conf" "$3"
check "shifts.waitlist_count" "$want_wait" "$4"
check "duplicate seq values" "0" "$5"
check "distinct students signed up" "$N" "$6"
check "every confirmed seq is below every waitlist seq (waitlist order follows seq)" "t" "$7"
check "waitlisted rows wrongly stamped promoted" "0" "$8"

if [ $errs -eq 0 ]; then RESULT="PASS"; else RESULT="FAIL"; fi
echo "result: $N parallel, $want_conf confirmed, $want_wait waitlist"
exit $([ "$RESULT" = "PASS" ] && echo 0 || echo 1)
