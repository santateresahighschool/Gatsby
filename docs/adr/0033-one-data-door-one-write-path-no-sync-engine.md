# 0033 One data door, one write path, scoped reads, and no local sync engine

Status: accepted, 2026-12-18. Builds on 0004 and 0013, and assumes the `write()` kit from 0028 (PR #42) lands first. Supersedes the speed line of 0010 (TanStack Query plus Realtime cache patching).

## Context

Gatsby's Postgres half already has the depth of a serious product, with about 260 functions, named error codes, RLS, an append-only ledger, batches with undo and grants checked through `can()`, while most of the TypeScript half changes React state and toasts success without ever calling those functions. The reads have the opposite problem: the teacher layout loads every shift, signup and student on every page, PostgREST silently stops at 1,000 rows, and four different conventions for calling an RPC sit side by side in `src/db`. With about ten builders working in parallel, every new feature would otherwise invent its own door, its own optimistic engine and its own copy of a rule that Postgres already enforces.

The tempting fix is a Linear-style sync engine with an IndexedDB mirror, a delta log and a websocket. Linear needs one because thousands of people edit one shared graph all day, whereas one Gatsby school is about 250 people, 640 shifts and 4,000 signups a year, edited mostly by one or two admins, so the whole year fits in the payload of one photo and the engine's costs (the schema mirrored in two places, conflict rules, and migrations that must also migrate every browser) would be paid on every future feature.

## Decision

All data goes through `src/db`, which is server-only and exposes reads and commands in CONTEXT.md words over one `core.ts` (`ctx()`, `call()` returning a `Result` with a named code, `rows()` that throws when a result reaches the row cap, `service()` for kiosk and cron), with one error dictionary in `src/lib/errors.ts`. Only `src/db` and `src/features/auth` import the Supabase clients.

Every list read takes a scope in its signature, either a date window, an id, or a cursor with a limit of at most 200, so an unbounded read cannot be written. Each route loads only its window behind a `loading.tsx`, and the teacher layout loads only the viewer, school, settings and nav counts.

Every write takes one path: a SECURITY DEFINER RPC that checks `can()`, enforces the invariant, raises a named code and has an inverse, a one-line command in `src/db`, a thin server action that revalidates narrow tags, and `write()` in the view, which owns optimistic apply, Undo, `⌘Z`, retry and the offline behavior by write class from DESIGN.md. React's `useOptimistic` and the settings `useWriter` move onto `write()` so there is one undo stack.

Rules that protect counts, credits, permissions, ordering, state transitions or list membership live in Postgres, and TypeScript reads the answer; the UI asks `useCan()` only to hide or disable.

There is no local sync engine. The client keeps a small normalized entity cache seeded by each route, refreshes on focus and reconnect, and uses live push only for the kiosk counter and the Today "here" list, through a per-shift Realtime broadcast with polling as the fallback.

## Consequences

Builders get one place to look for any read or write, and a reviewer can check the boundaries with lint rules and a CI script instead of memory. The cost is a foundation stretch (region, database safety, the door core and the write path) before most new writes, which AGENTS.md orders as a build sequence, and a client that is only as fresh as its last scoped read outside the two live surfaces.

Revisit the sync-engine question only if a district tenant has more than 20 admins editing the same shifts at once, a kiosk must run a full shift offline beyond what `door_sync` handles, or measured p75 navigation stays above one second after the read and region work has landed.
