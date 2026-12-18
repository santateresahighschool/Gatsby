# 0048 What production-ready means for Gatsby: gates, checks and the ranked gaps

Status: accepted (2026-12-18). Applies the mission of 0040 to the product as a whole; money and purchase requests are out of scope here because they live in Daisy (0045).

## Context

Gatsby started as one school's sign-up and hours tool and is now a multi-school SaaS product for any high school student body, with minors as most of its users and no price yet. A side project is allowed to be correct only on the happy path of one school; a product has to stay correct, private, fast and recoverable for schools whose admins we have never met. Until now nothing wrote down where that line is, so every builder guessed, and the audit below shows the guesses landed well on correctness in Postgres and badly on everything around it (deploys, monitoring, privacy paperwork, abuse).

## Decision

Gatsby is production-ready when every gate below passes, and each gate has one check a reviewer can run or open. A gate is DONE when its check passes today on main or prod, PARTIAL when some of it exists or it exists only in an open PR, and MISSING when nothing does. The status column is the audit of 2026-12-18 against origin/main 81b4043 and ourgatsby.com, and whoever closes a gate updates its line in the PR that closes it, so this file stays the scoreboard rather than a snapshot. Open PRs count as PARTIAL until they merge and their migrations are live.

### Tenancy

- T1 Row level security is on for every table. Check: every `create table` in `supabase/migrations` has an `enable row level security`. DONE (45 of 45).
- T2 No school can read or write another school's rows. Check: a SQL test creates two schools and asserts zero cross-school rows for every table and a `not_allowed` for every RPC family. PARTIAL (spot checks in `supabase/tests/pilot_rules.sql` M1, `kiosk.sql`, `cron_integrity.sql`; no sweep that covers every table and RPC).
- T3 A person can belong to more than one school and the active school is explicit. Check: membership tests pass. PARTIAL (merged in #62, ADR 0039, but its migration is not live on prod).

### Auth

- A1 Google and email-code sign-in both work on prod. Check: both reach a signed-in page on ourgatsby.com. DONE (ADR 0022, 0027, 0029).
- A2 Domain lock comes from the school row, never code. Check: no school domain literal in `src`. PARTIAL (#62 merged and locks domains to operators; #73 open; not live on prod).
- A3 Sign-in and kiosk attempts are rate limited in SQL. Check: `sign_in_attempts` throttle and kiosk `rate_limited` tests. DONE (`20261224070000_email_sign_in.sql`, `20261227100000_kiosk.sql`).
- A4 Public forms that cost us money or create rows (email code, `/start`, join links) carry bot protection. Check: a scripted submit without a token is refused. MISSING.
- A5 Sessions refresh, expire and can be revoked, and a suspended school's sessions stop working on the next request. Check: suspend test. PARTIAL (`src/proxy.ts` refreshes claims; no revoke or suspend path).

### Security

- S1 Prod sends CSP, `frame-ancestors`/X-Frame-Options, nosniff, Referrer-Policy and Permissions-Policy. Check: `curl -sI https://ourgatsby.com/`. MISSING (only HSTS today).
- S2 No secret in the repo or the client bundle, and every key has an owner and a rotation note. Check: a secret scan in CI and `NEXT_PUBLIC_` reviewed. PARTIAL (keys live in `.env.local` and Vercel; no scan).
- S3 Dependencies are audited on every PR. Check: `npm audit --omit=dev` in CI with zero high or critical. PARTIAL (zero findings today, not in CI).
- S4 Every SECURITY DEFINER function sets `search_path`, checks `can()` first and is not executable by `anon` unless it is meant to be public. Check: a CI script over `pg_proc`. PARTIAL (218 of 218 set `search_path`; `can()` and grants are held by review only).
- S5 Every free-text column has a length limit in SQL and every upload has a size limit. Check: a test inserts an oversized value and gets a named code. MISSING (no `char_length` checks; only the 3 MB server action limit in `next.config.ts`).
- S6 Admin and operator actions land in an append-only audit log with who, what and when. Check: a grant, void, suspend and export each write a row. PARTIAL (`access_log` for grants, voids keep reasons; nothing for operator actions or exports).
- S7 Dev routes are dead in production. Check: `/dev/console` returns 404 on prod. DONE (`src/app/dev/*/page.tsx`, `src/proxy.ts`).

### Privacy and minors

- P1 The privacy page is true. Check: every data flow in the data map appears on `/privacy` with its processor. PARTIAL with a false statement: `/privacy` says Gatsby collects no photos, while Paper In (ADR 0035) sends a photo of a sheet of student names to OpenRouter (`src/features/paper/actions.ts`), and OpenRouter is not named as a processor.
- P2 A data map lists each table, its data category, who can see it, its processor and its retention. Check: `docs/data-map.md` exists and a test fails when a migration adds a table the map lacks. MISSING.
- P3 Retention is enforced by cron, not by intent. Check: each retention row in the map has a job in `cron.job`. PARTIAL (sign-in attempts purge after a day; nothing else).
- P4 A person and a school can export their data. Check: one export per scope returns a file. PARTIAL (grading CSVs exist; no person or school export).
- P5 Deletion works with a grace period, for a person and for a whole school, and keeps the hours ledger's integrity by anonymizing. Check: a SQL test deletes and restores inside the grace window. MISSING.
- P6 The FERPA and COPPA posture is written: Gatsby acts as a school official under the school's direction, takes no under-13 accounts, and relies on school consent, plus California SOPIPA and Ed Code 49073.1 contract terms. Check: an ADR exists and `/privacy` and `/terms` agree with it. MISSING.
- P7 A district can sign a DPA without a lawyer call. Check: a DPA template based on the California Student Data Privacy Agreement sits at a public URL. MISSING.
- P8 Any model that sees student data runs with no training and no retention. Check: the provider and its settings are pinned in code and named on `/privacy`. MISSING.

### Reliability

- R1 Prod migrations follow one written process and prod never drifts from main. Check: the repo's migration versions minus `supabase_migrations.schema_migrations` on prod is empty. PARTIAL (process written in AGENTS.md by this ADR's PR; `20270101100000` from #62, `20270102100000_db_perf` and `20270103100000_cron_integrity` were merged but not live on 2026-12-18).
- R2 Backups exist and a restore has been done. Check: a dated restore drill into a scratch database in the incident runbook, repeated each term. MISSING (plan tier and point-in-time recovery unverified).
- R3 There is a place to try a change against real-shaped data before prod. Check: a preview deploy per PR against a staging database. MISSING (Vercel is not git-connected and there is one database).
- R4 Errors on prod reach a human. Check: a thrown test error shows up in the tracker within a minute. MISSING.
- R5 Downtime reaches a human. Check: an uptime monitor on `/` and `/sign-in` alerts within five minutes. MISSING.
- R6 A failed cron job reaches a human. Check: a job that fails produces an alert. PARTIAL (nine jobs with zero failures in the last day; nobody is told when one fails).
- R7 Schools can see when Gatsby is down. Check: a public status page. MISSING.
- R8 Merging to main deploys main. Check: prod's commit equals origin/main within ten minutes of a merge. MISSING (deploys are manual `vercel deploy --prod`).

### Speed (measured on prod, from California, median of three)

- SP1 Public pages answer with TTFB under 200 ms. Check: `curl -w %{time_starttransfer}`. PARTIAL (`/` 272 ms, `/sign-in` 216 ms, `/privacy` 132 ms).
- SP2 Every route sends `Server-Timing`, and server time stays under 300 ms per route on the year fixture (AGENTS.md rule 23). Check: the header on prod plus the perf test in CI. PARTIAL (`supabase/tests/db_perf.sql` exists; no `Server-Timing` anywhere in `src`).
- SP3 Real users see LCP under 1.5 s and INP under 100 ms at p75 on the student and console hot paths. Check: field data from Vercel Speed Insights or an equivalent. MISSING.
- SP4 Hot paths meet their latency: a sign-up tap shows confirmed in under 100 ms and commits in under 600 ms, a kiosk scan shows its result in under 500 ms, and a review decision moves to the next card in under 50 ms. Check: Playwright timings in CI. PARTIAL (`write()` is optimistic; nothing measures it).
- SP5 JavaScript stays inside a budget of 100 KB gzipped on `/` and 150 KB on any student route. Check: a bundle check in CI. MISSING (`/` ships 193 KB gzipped).

### Motion and polish

- M1 The splash plays once a visit and shells stream behind it. Check: ADR 0037 behavior on prod. DONE (#57).
- M2 Every data route has a loading, empty and error state, plus `not-found` and `global-error`. Check: a script counts `loading.tsx` and `error.tsx` against routes with data. PARTIAL (25 pages, 4 `loading.tsx`, 2 `error.tsx`, no `global-error.tsx`).
- M3 Motion respects `prefers-reduced-motion` everywhere it moves more than opacity. Check: shots with reduced motion on. PARTIAL.
- M4 Off-token type, spacing, color and motion cannot grow. Check: `check:tokens` in CI. DONE.

### Accessibility

- X1 Every screen passes axe at WCAG 2.2 AA at 390 and 1280. Check: axe inside the `shots` rig in CI with zero serious or critical findings. MISSING.
- X2 Every action is reachable by keyboard with a visible focus ring. Check: the keymap rows of ADR 0025 plus a tab-through test on the hot paths. PARTIAL.
- X3 Sign up, check-in and review work with VoiceOver on iPhone. Check: a recorded pass each term. MISSING.

### Onboarding

- O1 An advisor can start a school without us. Check: `/start` creates a live school on prod. PARTIAL (PR #70, ADR 0041, open).
- O2 Advisor to a live school with a roster in under three minutes. Check: a Playwright run of `/start` to first shift, timed. MISSING.
- O3 Staff join by invite and an admin approves them. Check: invite test. PARTIAL (PR #72 open).
- O4 A roster comes in from a CSV. Check: import test with a bad row named back to the advisor. PARTIAL (SignUpGenius import of ADR 0024 exists; CSV import is in a worktree with no PR).
- O5 A new school sees what is left to set up. Check: a checklist that empties itself as steps finish. MISSING.

### Support and ops

- OP1 An operator can list schools, their size and their last activity, and view one as its admin sees it. Check: an operator-only route. MISSING.
- OP2 An operator can suspend a school, which stops sign-in and sends without deleting data. Check: suspend test. MISSING.
- OP3 Each school has caps on what costs money or reputation (texts, model scans, emails, students). Check: a test that hits each cap and gets a named code. MISSING (Textbelt and OpenRouter spend is uncapped per school).
- OP4 Users can send feedback from inside the app and it reaches the operator. Check: a sent note arrives. MISSING.
- OP5 Mail from ourgatsby.com passes SPF, DKIM and an enforcing DMARC. Check: `dig TXT _dmarc.ourgatsby.com` shows `p=quarantine` or stricter and a test send passes all three. PARTIAL (SPF on `send.`, DKIM on `resend._domainkey`; DMARC is `p=none`).
- OP6 Support has one inbox and a stated answer time. Check: both on `/privacy` and in the app footer. PARTIAL (hello@antiwhisper.com, 30 days, on `/privacy` only).

### Quality gates

- Q1 CI runs ADR, tokens, typecheck, lint, unit tests, build and SQL tests on every PR. Check: `.github/workflows/ci.yml`. DONE.
- Q2 Playwright covers the hot paths (sign in, sign up and drop, kiosk scan, review decide, `/start`) in CI. Check: the job is red when a hot path breaks. MISSING (Playwright runs only the screenshot scripts).
- Q4 No screen claims success for a write that was not saved. Check: every success toast and optimistic row comes from `write()` with a server action as `commit`, and a Playwright test reloads after each hot-path write and finds the row. MISSING (the console's New shift showed "Created" and a row while sending nothing, found in the onboarding audit of 2026-12-18; a fix is in flight).
- Q5 Migration versions are unique. Check: a CI script fails when two files in `supabase/migrations` share a timestamp. MISSING (PR #70's `20270102100000_create_school.sql` collides with main's `20270102100000_db_perf.sql`, which breaks `supabase db reset`).
- Q3 A smoke check runs against prod after every deploy. Check: a script hits `/`, `/sign-in`, `/kiosk` and `/c/000000`, compares migration versions, and fails loudly. MISSING.

### Docs

- D1 AGENTS.md says how prod migrations and deploys are done. Check: the section exists and matches what was done. DONE in this ADR's PR.
- D3 A new builder can run Gatsby locally against a local database without touching prod. Check: AGENTS.md's Run locally section works from a fresh worktree. DONE in this ADR's PR (before it, every worktree's `.env.local` pointed at prod and the seed accepted no real school domain).
- D2 An incident runbook covers restore, key rotation, suspend and a data request. Check: `docs/runbook.md`. MISSING.

Scoreboard on 2026-12-18: 9 DONE, 24 PARTIAL, 29 MISSING across 62 gates.

## Ranked gaps

Ranked by value per dollar of build, weighted toward what could hurt a minor or lose a school's data first, then what lets us see and fix trouble, then speed and polish. S is under a day for one builder, M is one to three days, L is more.

1. P1, P8: make `/privacy` true about Paper In photos, name OpenRouter, and pin a provider route with no training and no retention. S, and the highest value per dollar on this list because the current page states something false about minors' data.
2. R1, Q3, Q5: apply the three drifted migrations, add `scripts/smoke.mjs` that diffs migration versions and hits the four live pages after every deploy, and a CI check that migration versions are unique. S.
3. S1: security headers and a CSP in `next.config.ts`, report-only for a week, then enforcing. S.
4. R4, R5, R6, OP5: error tracking, an uptime monitor, a cron failure alert from `cron.job_run_details` by Resend, and DMARC moved to quarantine. S.
5. R8, R3: connect the Vercel project to GitHub for previews and deploy on merge, and stand up a staging database for previews. M, and it needs Josh to grant Vercel write on the repo.
6. A4, S5: bot protection on the email code, `/start` and join links, and SQL length limits on every free-text column. M.
7. Q2, Q4, SP4: Playwright hot-path tests in CI that reload after every write to prove it was saved and assert the latency budgets. M.
8. P2 to P7: the minors pack, a data map with its test, the FERPA and COPPA ADR, retention jobs, person and school export, deletion with a grace period, and a DPA template based on the California SDPA. L, split across two builders.
9. OP1 to OP3, A5: operator console, suspend and per-school caps on texts and model scans. M.
10. R2, D2: confirm the backup tier, run and record a restore drill into scratch, and write the incident runbook. S.
11. SP2, SP5, SP1: `Server-Timing` on every route, a bundle budget in CI and lazy-loading the home page's heavy chunks. M.
12. X1, M2: axe in the `shots` rig and the missing `loading.tsx`, `error.tsx`, `not-found` and `global-error` states. M.
13. T2, S4: a generated cross-school sweep test and a CI check over `pg_proc` for `can()` and grants. M.
14. O2, O5, OP4, OP6: the timed three-minute onboarding run, the setup checklist, in-app feedback and support in the footer. M, after #70 and #72 land.
15. R7, X3, S2, S3: status page, a VoiceOver pass, a secret scan and `npm audit` in CI. S each.

## Cheap ideas we take

- The prod smoke script doubles as the migration drift check, so one file closes two gates.
- Cron failures alert through the Resend account we already pay nothing for, by a job that reads `cron.job_run_details`, so no new vendor is needed for R6.
- Field speed data comes from Vercel Speed Insights on the existing project rather than a new analytics vendor, which keeps the privacy page short.
- The data map test is the same trick as `check:adr`: a script that fails when a migration names a table the map does not.

## Consequences

A builder or reviewer can now say whether Gatsby is ready in terms of gates instead of taste, and the scoreboard line is the one number to move. The order favors closing the privacy and recovery gaps before adding modules, which delays new features by about a week of builder time. Two gates need Josh rather than a builder: granting Vercel write on the GitHub repo (R8) and deciding whether student names on a sheet photo may go to a third-party model at all (P8), where the recommended default is yes with a zero-retention provider and the disclosure on `/privacy`.
