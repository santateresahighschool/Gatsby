#!/usr/bin/env bash
# Runs supabase/tests/*.sql (or the files named as arguments) in one of two places, never prod.
#   supabase/tests/run-sql.sh [files]   on the gatsby-staging cloud project when GATSBY_STAGING_DB_URL is set: brings
#                                       staging up to this checkout's migrations first, and each test rolls itself back
#   CI (no staging URL): builds a scratch Supabase Postgres from every migration plus the seed in the container CI starts
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

if [ -n "${GATSBY_STAGING_DB_URL:-}" ] && [ -z "${CI:-}" ]; then
  bash supabase/staging.sh
  # Race tests open dblink connections back to the database and read the password from PGPASSWORD.
  PGPASSWORD=$(python3 -I -c 'import sys, urllib.parse as u; print(u.unquote(u.urlparse(sys.argv[1]).password or ""))' "$GATSBY_STAGING_DB_URL")
  [ -n "$PGPASSWORD" ] || { echo "GATSBY_STAGING_DB_URL has no password" >&2; exit 1; }
  export PGPASSWORD
  [ "$#" -gt 0 ] || set -- supabase/tests/*.sql
  bad=0
  for t in "$@"; do
    echo "== $t"; psql "$GATSBY_STAGING_DB_URL" -v race_conn="$GATSBY_STAGING_DB_URL" -q -f "$t" || bad=1
  done
  exit $bad
fi

export PGHOST=${PGHOST:-localhost} PGPORT=${PGPORT:-54322} PGDATABASE=postgres PGPASSWORD=${PGPASSWORD:-pw}

for _ in $(seq 60); do pg_isready -q && break; sleep 2; done
sleep 5

psql -U postgres -v ON_ERROR_STOP=1 -q <<'SQL'
drop schema if exists public cascade;
create schema public;
grant usage on schema public to anon, authenticated, service_role;
grant all on schema public to postgres;
truncate auth.users cascade;
SQL

# Hosted Supabase reads the JWT from request.jwt.claims; the plain image only knows request.jwt.claim.sub and has no auth.jwt().
psql -U supabase_admin -v ON_ERROR_STOP=1 -q <<'SQL'
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim', true), ''),
                  nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
SQL

for f in supabase/migrations/*.sql supabase/seed.sql; do
  psql -U postgres -v ON_ERROR_STOP=1 -q -f "$f" >/dev/null || { echo "migration failed: $f"; exit 1; }
done

bad=0
for t in supabase/tests/*.sql; do
  echo "== $t"
  psql -U postgres -q -f "$t" || bad=1
done
exit $bad
