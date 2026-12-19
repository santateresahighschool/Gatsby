# Prod migrations and deploy

Vercel is not connected to git, so a merge to main changes nothing live until someone applies its migrations and deploys by hand, in this order.

1. Pull main into the deploy checkout with `git -C ~/gatsby pull --ff-only`.
2. List what prod lacks by diffing the filename versions in `supabase/migrations` against `select version from supabase_migrations.schema_migrations` on prod.
3. Apply each missing migration in filename order, one transaction each, with `psql` against `host=db.$SUPABASE_PROJECT_REF.supabase.co port=5432 dbname=postgres user=postgres sslmode=require`, `PGPASSWORD` set from `SUPABASE_DB_PASSWORD` in `~/gatsby/.env.local`, and `-v ON_ERROR_STOP=1 -q -1 -f <file>`. Never print the password or the env file.
4. Record each one with `insert into supabase_migrations.schema_migrations (version, name) values ('<timestamp>', '<rest of filename without .sql>')`, then rerun the diff from step 2 and confirm it is empty.
5. Deploy with `vercel deploy --prod --yes` from `~/gatsby`, and confirm with `vercel inspect https://ourgatsby.com` that the deployment is Ready.
6. Live-check `/` and `/sign-in` (200), `/kiosk` (redirects to sign-in when signed out) and `/c/000000` (answers, no 5xx) on https://ourgatsby.com.

SQL tests run only on gatsby-staging or CI's throwaway container (`supabase/tests/run-sql.sh`), never against prod. A migration that touches cron, grants or RLS is applied before the deploy that depends on it, and a deploy whose migrations failed is not run.
