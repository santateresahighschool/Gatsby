# 0001 Fresh start, cherry-pick by idea

Status: accepted, 2026-12-17

## Context

The old `sthsasb-com` codebase (261 commits, about 32K lines, 54 migrations) carries the best correctness work in the product, but it also carries a mock backend that doubles every change, STHS-only features (ASB tables, LTA rota, crews), Daisy club leftovers, hardcoded ESUHSD domains, a hand-applied migration history with gaps, and password auth.

## Decision

Gatsby starts as a new repo with a single baseline schema. Code comes over by idea: an agent reads the old module and rewrites it against this repo's words, schema and tests. Nothing is copied wholesale.

Port, in this order:

1. The pure rules in `src/lib/data/core` (signup slots, overlap, cancel windows, check-in token, school calendar, pace line, triage flags), with their tests.
2. The ideas behind the signup, attendance and hours-ledger RPCs (old migrations 0031 to 0033 and 0052), rewritten as one baseline migration, together with the GZ error-code map.
3. The calendar feed with hashed tokens, and log redaction.
4. The triage deck interaction and the series-scoped edits in the planner, with the UI redone.

Leave behind the mock data store, the legacy tables (club submissions, tasks, messages, paperwork), Daisy links and colors, the ASB tables, LTA and crews features, the stale seed data, the vendored gstack skills and every school-specific constant.

## Consequences

The old repo stays read-only as a reference until the pilot runs on Gatsby. Edge cases the old code handled become requirements here (see 0004), so nothing learned is lost when the code is.
