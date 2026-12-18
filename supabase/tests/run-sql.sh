#!/usr/bin/env bash
# Builds a scratch Supabase Postgres from every migration plus the seed, then runs every supabase/tests/*.sql.
# CI starts the container; locally:
#   docker run -d --name gatsby-scratch -e POSTGRES_PASSWORD=pw -p 54499:5432 public.ecr.aws/supabase/postgres:17.11.0.004
#   PGPORT=54499 supabase/tests/run-sql.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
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
