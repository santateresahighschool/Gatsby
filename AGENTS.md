# Gatsby agents guide

## Read order

1. `northstar.md` for why and the hard rules.
2. `CONTEXT.md` for the words (shift, not slot; signup, not RSVP).
3. `docs/adr/README.md`, then only the ADRs that touch your task.

## Map

`DESIGN.md` is the visual contract: read it before touching any screen. Code is a Next.js app on npm.

- `src/app/`: routes only, thin. `(student)` holds the phone screens, plus `kiosk`, `teacher` and `check-in`.
- `src/features/<domain>/`: the real work, one folder per domain (shifts, signups, review, calendar, students, kiosk and so on). Routes import from here.
- `src/ui/`: restyled primitives (button, dialog, drawer, switch, toast). Screens compose these instead of raw markup.
- `src/db/`: the single data door. Fixtures today, Supabase later; nothing else reads data directly.
- `src/lib/`: small shared helpers.
- `docs/adr/`: decisions, numbered, superseded and never edited away.
- `scripts/`: `check-adr-index.mjs` fails when an ADR is missing from the index; `screenshots.mjs` shoots every screen from a running app.

Scripts: `npm run dev`, `typecheck`, `lint`, `build`, `check:adr`, and `shots` (needs the app running; BASE and OUT override the defaults).

## Workflow

- One branch and one PR per piece of work, squash-merged, and main stays green.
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
