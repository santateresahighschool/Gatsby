# Gatsby agents guide

## Read order

1. `northstar.md` for why and the hard rules.
2. `CONTEXT.md` for the words (shift, not slot; signup, not RSVP).
3. `docs/adr/README.md`, then only the ADRs that touch your task.

## Map

`DESIGN.md` is the visual contract and the reviewer's checklist: read it before touching any screen. Code is a Next.js app on npm.

- `src/app/`: routes only, thin. `(student)` holds the phone screens, plus `kiosk`, `teacher` and `check-in`.
- `src/features/<domain>/`: the real work, one folder per domain (shifts, signups, review, calendar, students, kiosk and so on), each with its views, a thin `actions.ts` and pure rules.
- `src/ui/`: restyled primitives (button, dialog, drawer, switch, toast) with no domain knowledge. Screens compose these instead of raw markup.
- `src/db/`: the single data door to Supabase, server-only; nothing else reads or writes data.
- `src/lib/`: pure helpers and the client engines (time, the write path, the entity cache).
- `docs/adr/`: decisions, numbered, superseded and never edited away.
- `scripts/`: repo checks and the screenshot rig.

Scripts: `npm run dev`, `typecheck`, `lint`, `test`, `build`, `check:adr` (ADR index and settings registry), `check:tokens` (fails when a file gains off-token type, spacing, color or motion against `scripts/tokens-baseline.json`; after you reduce drift, `npm run check:tokens -- --update` locks the lower count in; run `--update` in the same PR whenever you rename or move a file, since a moved file reads as new with a baseline of 0), and `shots` (shoots every screen at 390 and 1280 from a running app; BASE, OUT and ONLY override the defaults).

## Architecture

The target shape, decided in ADR 0033, is one door for data, one path for writes and Postgres as the only judge of what is true. Imports point down only: `app` may use `features`, `db`, `ui` and `lib`; `features` use `db` from server files only, plus `ui` and `lib`; `ui` uses only `lib`; `lib` uses nothing above it; a client component imports nothing from `@/db` except `@/db/types`; and `@/lib/supabase/*` is imported only by `src/db` and `src/features/auth`.

- The door is `src/db`: one `core.ts` with `ctx()`, `call()` for RPCs returning `Result` (`{ ok: true, data } | { ok: false, code, error }`), `rows()` for selects that throws when a result reaches the row cap, and `service()` for kiosk and cron paths, then one file per CONTEXT noun exporting reads (`getX`, `listX`) and commands named after the RPC (`sign_up` becomes `signUp`). Error copy for every SQL code lives once in `src/lib/errors.ts`.
- Reads are scoped: every list read takes a date window, an id, or a cursor with a limit of at most 200 in its signature, so loading everything cannot be written. Each route loads only its own window behind a `loading.tsx`, and the teacher layout loads only the viewer, school, settings and nav counts.
- There is one write path, in four pieces each in exactly one place: a SECURITY DEFINER RPC that checks `can()`, enforces the invariant, raises a named code and has an inverse; a one-line command in `src/db/<noun>.ts`; a server action in `src/features/<d>/actions.ts` that calls it, revalidates narrow tags and returns the `Result`; and the view calling `write({ label, key, apply, revert, commit, undoCommit, class })` from `src/lib/write.ts`, which owns toasts, Undo, `⌘Z`, retry and the offline rules by write class in DESIGN.md. There is no second optimistic engine, so `useOptimistic` and `useWriter` move onto `write()`.
- SQL owns invariants: anything that protects a count, credit, permission, order or state transition, or decides which rows a list or count includes, is a constraint, RPC or view, and TypeScript only formats, sorts for display and guesses optimistically. Permissions are enforced by RLS and `can()`; the UI reads a `viewer` with capabilities and asks `useCan()` only to hide or disable.
- No local sync engine: the client keeps a small normalized entity cache (`src/lib/cache.ts`) seeded by each route, refreshes on focus and reconnect, and spends live push only on the kiosk counter and the Today "here" list.

Where a rail named here (`core.ts`, `cache.ts`, `errors.ts`, `write.ts`) has not landed yet, build to its intent and leave a TODO naming its foundation step below, and never write a local copy of it.

## Build order

Foundations first, one PR each, then one tracer bullet through every layer, then slices in the order that unblocks the most.

1. F1 region and timing: functions pinned next to the database, `Server-Timing` on every route.
2. F2 database safety: missing indexes, RLS helpers wrapped as `(select fn())`, the year-of-data fixture and a perf gate in CI.
3. F3 the door core: `core.ts`, `errors.ts`, scoped signatures for the list reads, ESLint boundary and size rules and `scripts/check-taste.mjs`, with every caller moved and no behavior change.
4. F4 the write path: `write.ts` (PR #38), `cache.ts` with `<Seed>`, `useWriter` re-expressed on `write()`, and the action template.
5. T1 student sign up and drop for real with the first Playwright hot-path test; the real writes landed in #39 on `useOptimistic` and move onto `write()` in F4.
6. S1 console reads: layout diet, per-route scoped reads into the cache, `loading.tsx` everywhere, the store split into cache and chrome.
7. S2 review stages D/A decisions locally and writes them once on Confirm; confirmed Review marks are final, with no Undo (ADR 0059).
8. S3 permissions in the UI: `my_access()`, `ViewerProvider`, `useCan`, `requireConsole()`.
9. S4 scheduling writes through `generate_shifts`, deleting the TypeScript series expansion.
10. S5 people and hours writes, with ledger edits as void plus replacement.
11. S6 the real kiosk on `scan`, `kiosk_check_in_name` and `door_*`, with the per-shift broadcast.
12. S7 API routes onto `src/db` service functions, settings reads that stop swallowing errors, column-restricted `schools` reads.
13. S8 depth: pagination, prefetch, keymap rows in the registry, person-scoped preferences.

## Code-taste rules

Each rule is one line a builder follows and a reviewer checks. The tag says how it is held: [lint] by ESLint, [ci] by a script in CI, [review] by the reviewer. `check:tokens` and the settings check run today; the other [lint] and [ci] checks arrive with F3, and until then the reviewer holds them.

1. Only `src/db` and `src/features/auth` import `@/lib/supabase/*`, and `.from(` or `.rpc(` appears nowhere else. [lint, ci]
2. Every list read in `src/db` takes a scope (window, id, or cursor with limit at most 200) and goes through `rows()`. [ci, review]
3. No local-only writes: a handler that changes persisted data calls `write()` with a server action as `commit`. [ci, review]
4. Undo is offered only when an `undoCommit` reaches the database; a write without an inverse RPC shows a done toast and no Undo, the one exception to DESIGN.md's Undo check. [review]
5. Counts, credits, permissions, ordering, state transitions and list membership live in Postgres; TypeScript reads the answer. [review]
6. Every RPC is SECURITY DEFINER with `set search_path = ''`, checks `can()` first, raises named codes, and has a SQL test with the happy path plus one assertion per code. [ci]
7. Migrations are append-only and idempotent, stay in the area's reserved timestamp range, and wrap RLS helper calls as `(select fn())`. [ci]
8. All RPCs go through `call()` and return `Result`; error copy comes from `src/lib/errors.ts` and names the problem and the fix. [ci]
9. Server actions live in `src/features/<d>/actions.ts`, stay under 15 lines (call db, revalidate narrow tags, return `Result`) and never revalidate a layout. [ci, review]
10. Routes are thin: `page.tsx` gates, makes one scoped read and renders one feature view, and every route with data has a `loading.tsx`. [ci]
11. Layering follows the import rules in Architecture. [lint]
12. Files stay under 300 lines and functions under 60, split by responsibility; generated types and SQL are exempt. [lint]
13. Props carry domain types from `src/db/types.ts`, never raw Supabase rows; mapping happens once, in `src/db`. [lint]
14. Every view renders loading (skeleton after 200ms), empty (one line plus the action and its key), error (problem, fix, Retry) and the year-of-data version on purpose. [review]
15. Names come from CONTEXT.md (shift, signup, admin or console in new code), reads are `getX` and `listX`, commands are the RPC verb in camelCase, files are kebab-case. [ci, review]
16. School facts come from the school row or the registry, so no timezone, domain, goal or URL literal appears in code, and time goes through `src/lib/time.ts` with the school's `tz`. [ci]
17. Every toggle, number or preference is a registry row with a default that is right for a school that never opens Settings. [ci: `check:adr`]
18. Every new action is in the palette, and a single-key binding goes into the keymap rows of ADR 0025, never bound ad hoc. [ci, review]
19. UI uses DESIGN.md tokens and `src/ui` primitives only, with no color literal, no raw `<button>` in features and no off-scale spacing or type. [ci: `check:tokens`, review]
20. No silent failure: a `catch` returns a `Result`, shows an error toast, or carries a one-line comment naming why swallowing is right. [lint, ci]
21. No demo behavior in shipped paths; simulators, fake timers and fixtures live in `supabase/seed.sql` and tests. [review]
22. A bug fix adds a test at the lowest layer that would have caught it, SQL before node before Playwright. [review]
23. Budgets hold on the year fixture: teacher layout payload under 30 KB, server time under 300ms per route, no unscoped query. [ci]
24. Client state is split, with entities in the cache and chrome (dialogs, palette, selection) in the view or a chrome context, never one provider. [review]

## Run locally

Every worktree's `.env.local` is a copy of the one in `~/gatsby` and points at the production database, so `npm run dev` with it reads and writes real student data. Never run the app, a script or a test against it. Local runs use the gatsby-staging cloud project instead (ADR 0071), and nothing here needs Docker.

1. `bash supabase/staging.sh` brings staging up to your checkout's migrations; it needs `GATSBY_STAGING_DB_URL` from `~/.zshenv` and refuses any database not marked `gatsby-staging`. A run that stops on a version clash means two migration files share a timestamp; rename yours to the next free one in its range.
2. `bash supabase/tests/run-sql.sh [files]` runs the SQL tests (all of them by default) against staging after step 1. Each test rolls back or deletes what it made, and a new test must do the same.
3. For a database-backed walk, write a `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` set from `GATSBY_STAGING_SUPABASE_URL`, `GATSBY_STAGING_ANON_KEY` and `GATSBY_STAGING_SERVICE_ROLE_KEY` in `~/.zshenv`, and leave out `SUPABASE_DB_PASSWORD`, `TEXTBELT_KEY`, `CANVAS_TOKEN` and `RESEND_API_KEY`, so no text, grade or email can leave staging. Then `npm run dev -- -p <port>`.
4. Sign in without email by asking the auth admin API for a code: `auth.admin.generateLink({ type: 'magiclink', email })` with the staging service key returns `properties.email_otp`, which the six-digit sign-in screen accepts. Staging's own mailer is never used.
5. The seeded school accepts `students.sths.example` and `students.esuhsd.org` for students and `sths.example` and `esuhsd.org` for staff, so a roster email from the seed signs in as its role. Use only made-up addresses at those domains.
6. Staging is shared: build your own fixtures with unique addresses, never truncate, and leave `bash supabase/staging.sh --reset` (which rebuilds everything from the checkout it runs in, the lead's on main, plus the seed) to the lead.

## Prod migrations and deploy

Vercel is not connected to git, so a merge to main changes nothing live until someone applies its migrations and deploys by hand, in this order.

1. Pull main into the deploy checkout with `git -C ~/gatsby pull --ff-only`.
2. List what prod lacks by diffing the filename versions in `supabase/migrations` against `select version from supabase_migrations.schema_migrations` on prod.
3. Apply each missing migration in filename order, one transaction each, with `psql` against `host=db.$SUPABASE_PROJECT_REF.supabase.co port=5432 dbname=postgres user=postgres sslmode=require`, `PGPASSWORD` set from `SUPABASE_DB_PASSWORD` in `~/gatsby/.env.local`, and `-v ON_ERROR_STOP=1 -q -1 -f <file>`. Never print the password or the env file.
4. Record each one with `insert into supabase_migrations.schema_migrations (version, name) values ('<timestamp>', '<rest of filename without .sql>')`, then rerun the diff from step 2 and confirm it is empty.
5. Deploy with `vercel deploy --prod --yes` from `~/gatsby`, and confirm with `vercel inspect https://ourgatsby.com` that the deployment is Ready.
6. Live-check `/` and `/sign-in` (200), `/kiosk` (redirects to sign-in when signed out) and `/c/000000` (answers, no 5xx) on https://ourgatsby.com.

SQL tests run only on gatsby-staging or CI's throwaway container (`supabase/tests/run-sql.sh`), never against prod. A migration that touches cron, grants or RLS is applied before the deploy that depends on it, and a deploy whose migrations failed is not run.

## Workflow

- One branch and one PR per piece of work, squash-merged, and main stays green.
- Every request starts as an intent card, five lines written before any build: what Josh said in his words, who it is for and the job they are doing, the observable target that will be visibly or measurably different, the lane, and any question only Josh can answer (money, who is contacted, build or cut, minors' data, security, irreversible sends), with everything else decided by the lead. A vague ask is diagnosed before it is prescribed, so "looks off" starts from before-shots and the Review gate in DESIGN.md, "feels slow" starts from a measurement on the year fixture, a new capability is a vertical slice in the order migration and SQL test, db command, action, view on `write()`, palette row, registry row, Playwright test, and a rule change goes to SQL and an ADR with the UI following through `useCan`.
- Fast lane is for a change with no migration, no new route, server action or write, about three files in one area, no northstar rule touched and a clean revert, such as spacing, copy, a token misuse or a missing key hint; the intent card plus a three-box Done-when stands in for a spec, one builder does it and one judge checks it. Anything else is full lane: diagnose, spec with what-if and feedback rows, a Done-when per task with no unmeasured adjective, build, judge. A fast-lane task that needs a file outside its named ones stops and is re-carded as full lane.
- Every PR body carries the evidence block in `.github/pull_request_template.md`, with before and after shots at 390 and 1280 taken from the same seeded state on main and on the branch.
- A builder never judges its own PR. The reviewer re-runs or opens the proof behind every Done-when box, runs the Review gate in DESIGN.md on the shots, and confirms only the task's named files changed; any no sends it back, and three failed attempts park the task with its failures for the lead.
- A taste correction from Josh becomes a line in DESIGN.md's Taste log, or a check, in the next PR, so it is never said twice.
- A decision that changes how the product works gets an ADR in the same PR.
- Port from the old `sthsasb-com` codebase by idea, not by copying files: read the old code, then rewrite it against this repo's words and schema (ADR 0001).
- Never commit staff names, emails, invite codes or student data. This repo is public.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
