# Gatsby agents guide

Read `docs/agents/tokens.md` first: it is how every agent here keeps turns and reads cheap. Then read only what your task touches, by section, not whole files.

## Read order

1. `northstar.md` for why and the hard rules.
2. `CONTEXT.md` for the words (shift, not slot; signup, not RSVP).
3. `docs/adr/README.md`, then only the ADRs that touch your task.
4. `docs/agents/repo-map.md` instead of exploring the tree.

## Map

| Need | Read |
| --- | --- |
| Where code lives, file by file | `docs/agents/repo-map.md` |
| Data door, write path, import rules | `docs/agents/architecture.md` |
| The 24 code-taste rules a reviewer checks | `docs/agents/code-taste.md` |
| Intent cards, fast and full lane, review | `docs/agents/workflow.md` |
| Run the app or SQL tests on staging | `docs/agents/run-locally.md` |
| Apply prod migrations and deploy | `docs/agents/deploy.md` |
| Foundation build order (history) | `docs/agents/build-order.md` |
| Tokens, layout, copy, Review gate, Taste log | `DESIGN.md`, index at its top |
| Token and turn budget for agents | `docs/agents/tokens.md` |

Code is a Next.js app on npm: `src/app` routes (thin), `src/features/<domain>` the real work, `src/ui` primitives, `src/db` the only data door, `src/lib` pure helpers and the client engines, `scripts` checks and the screenshot rig.

Scripts: `npm run dev`, `typecheck`, `lint`, `test`, `build`, `check:adr` (ADR index and settings registry), `check:tokens` (off-token drift against `scripts/tokens-baseline.json`; `-- --update` locks a lower count in, and is required in the same PR when you rename or move a file, since a moved file reads as new with a baseline of 0), `verify` (all the CI checks but build, quietly, in one call), and `shots` (every screen at 390 and 1280 from a running app; BASE, OUT and ONLY override the defaults).

## Hard rules

- Data goes through `src/db` only, writes through one RPC, one db command, one action and `write()`, and Postgres owns every invariant (ADR 0033, architecture.md).
- Imports point down: `app` uses `features`, `db`, `ui`, `lib`; `features` use `db` from server files only; `ui` uses only `lib`; a client component imports only `@/db/types` from `@/db`.
- Code-taste rules 1 to 24 bind every PR; "AGENTS.md rule N" anywhere means rule N in `docs/agents/code-taste.md`.
- Never run the app, a script or a test against the production database in `.env.local`; use gatsby-staging (run-locally.md).
- A merge to main changes nothing live; prod migrations and deploy are by hand (deploy.md).
- One branch and one PR per piece of work, squash-merged, main stays green, and a builder never judges its own PR.
- A decision that changes how the product works gets an ADR in the same PR; a taste correction from Josh becomes a Taste log line or a check.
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
