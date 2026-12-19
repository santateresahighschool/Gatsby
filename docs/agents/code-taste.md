# Code-taste rules

Moved from AGENTS.md. ADRs, DESIGN.md and scripts that cite "AGENTS.md rule N" mean rule N here.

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
