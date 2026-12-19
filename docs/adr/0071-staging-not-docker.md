# 0071 Builders test against a cloud staging project, not Docker

Status: accepted (2026-12-18). Replaces the local Supabase stack in AGENTS.md's Run locally.

## Context

Josh wants everything hosted and no Docker. Prod is Vercel plus a cloud Supabase project, and Docker on the Mac mini existed only so builders could run a local Supabase for SQL tests and database-backed walks; when the VM hung, every database task stalled with it.

## Decision

- A free Supabase project, gatsby-staging, holds every migration plus the seed. Its connection string is `GATSBY_STAGING_DB_URL` in `~/.zshenv`, and its database carries the comment `gatsby-staging`, which every staging script checks before it writes.
- `supabase/staging.sh` applies the migrations staging lacks in filename order and records them in `supabase_migrations.schema_migrations`, as prod does; `--reset` rebuilds public, auth users and the seed from scratch. Cron jobs stay scheduled but inactive, so staging never sends anything.
- `supabase/tests/run-sql.sh` runs the SQL tests against staging when that variable is set, after bringing staging up to the checkout's migrations. Each test rolls itself back or deletes what it committed, so staging stays clean between runs.
- CI keeps its throwaway Postgres container on GitHub's runners, which needs nothing on our machines.

## Consequences

Staging is shared, so a branch's unmerged migration lands there before review; a lead runs `supabase/staging.sh --reset` when staging drifts from main, never while a walk is running. Tests run slower over the network than on a local container. Supabase pauses a free project after a week without traffic, and a paused staging is restored from the dashboard.
