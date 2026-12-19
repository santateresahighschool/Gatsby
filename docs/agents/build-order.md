# Build order

Moved from AGENTS.md. The foundation-first sequence from ADR 0033; many steps are done, so check git log before building to one.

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
