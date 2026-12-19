#!/usr/bin/env bash
# Applies supabase/migrations to the gatsby-staging cloud project, the shared database for SQL tests and DB-backed
# walks (ADR 0071). Never prod: it refuses any database whose comment is not 'gatsby-staging'.
#   bash supabase/staging.sh           apply the migrations staging lacks, in filename order, one transaction each
#   bash supabase/staging.sh --reset   drop public, auth users and cron jobs, then apply every migration and the seed
# Needs GATSBY_STAGING_DB_URL (in ~/.zshenv). Cron jobs stay scheduled but inactive, so staging never runs them.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
url=${GATSBY_STAGING_DB_URL:?GATSBY_STAGING_DB_URL is not set (see ~/.zshenv)}
q() { psql "$url" -v ON_ERROR_STOP=1 -qAt "$@"; }

marker=$(q -c "select coalesce(shobj_description(oid, 'pg_database'), '') from pg_database where datname = current_database()")
[ "$marker" = gatsby-staging ] || { echo "refusing: target database is not marked gatsby-staging" >&2; exit 1; }
# Even a failed run leaves every cron job inactive, so staging never sends anything.
trap 'q -c "do \$\$ begin if to_regclass('"'"'cron.job'"'"') is not null then perform cron.alter_job(jobid, active := false) from cron.job where active; end if; end \$\$" >/dev/null || true' EXIT

q <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
SQL

if [ "${1:-}" = --reset ]; then
  q <<'SQL'
do $$ begin if to_regclass('cron.job') is not null then perform cron.unschedule(jobid) from cron.job; end if; end $$;
drop schema if exists public cascade;
create schema public;
grant usage on schema public to anon, authenticated, service_role;
grant all on schema public to postgres;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
truncate auth.users cascade;
truncate supabase_migrations.schema_migrations;
SQL
fi

applied=$(q -c "select version || '_' || name from supabase_migrations.schema_migrations")
n=0
for f in supabase/migrations/*.sql; do
  base=$(basename "$f" .sql); version=${base%%_*}
  grep -Fqx "$base" <<<"$applied" && continue
  if grep -q "^${version}_" <<<"$applied"; then
    echo "version clash: $base shares $version with $(grep "^${version}_" <<<"$applied"); rename it to the next free timestamp" >&2; exit 1
  fi
  { cat "$f"; printf "\ninsert into supabase_migrations.schema_migrations (version, name) values ('%s', '%s');\n" "$version" "${base#*_}"; } \
    | psql "$url" -v ON_ERROR_STOP=1 -q -1 >/dev/null || { echo "migration failed: $f" >&2; exit 1; }
  echo "applied $base"; n=$((n + 1))
done

if [ "${1:-}" = --reset ]; then
  psql "$url" -v ON_ERROR_STOP=1 -q -f supabase/seed.sql >/dev/null || { echo "seed failed" >&2; exit 1; }
  echo "seeded"
fi
echo "staging is current ($n applied)"
