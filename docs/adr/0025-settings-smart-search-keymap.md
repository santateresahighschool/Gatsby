# 0025 Settings registry, smart search and the WASD keymap

Status: accepted, 2026-12-18. Extends 0010 and 0018, is superseded in part by 0059 (the Review keys `S`, `Z`, `Space` and `Shift+D`/`Shift+A`), and supersedes the old `A` attended and `N` absent keys in the Keyboard section of `DESIGN.md`.

## Context

Gatsby rolls out on 2027-01-05 and about ten builders are changing the teacher console in parallel. Mr. Pham needs to hide the features he does not use, tune a handful of numbers, find any of that from Cmd-K without remembering where it lives, and run Review with the left hand on `WASD` while the right stays on the mouse. Left alone, each builder would add its own toggle, palette row and hotkey, and the three would drift apart within a week. The three parts below share one spine instead: a single typed registry of everything a teacher can change or open, and a single keymap table, so that nothing gets a settings row, a palette row or a key except through those two tables.

## Decision

### Settings storage and registry

New feature flags and tunables live in one column, `schools.settings jsonb not null default '{}'`, so adding a toggle never needs a migration, and a missing key means the registry default, which makes a fresh school and an old school behave the same. The values that already have real columns (`hours_goal`, `reminder_hour`, `checkin_opens_minutes`, `promotion_cutoff_minutes`) stay real columns. Every write goes through `update_school_setting(p_key, p_value)`, a security definer function that checks the caller is an admin, checks the key against a hard-coded allowlist with a type, range and option list per key, writes either the real column or `settings -> key`, and inserts a `settings_changes` row with the old and new value, the actor and the time. It returns the old value so the client can undo with one more call, which is how the 6-second Undo toast and `Cmd-Z` work on Settings. `settings_changes` also answers "who turned texts off" without a support thread.

Two flags have side effects on queues, handled inside the same function. Turning texts off moves queued `outbound_messages` to `canceled` with the error `texts_off`, and turning them back on restores exactly those rows, so Undo is lossless. Turning Canvas sync off pauses `canvas_pushes`, which stay `queued`, and never cancels them. Because a flag nobody reads is not a switch, the sender and the Canvas worker must call `school_setting()` before sending or pushing, not only rely on the queue state.

Students never read `schools.settings` through the app. They get the few flags they may know (leaderboard scope, rank numbers, hour requests, waitlist) from `my_school_flags()`, a security definer function that returns only those.

`src/features/settings/registry.ts` is the typed list of settings, actions and pages. Each row carries a stable id, label, section, keywords, a one-sentence intent written as what a teacher wants, a scope, an optional feature switch, and for settings the store, default and control. The Settings page renders it, the palette searches it, Jev reads the intents, and `REGISTRY_VERSION`, a hash of every id and intent, busts the Jev cache when an intent changes. The file has no runtime imports so Node and the Jev route can load it directly. `scripts/check-settings.mjs` runs in `npm run check:adr` and fails CI when a writable setting is missing from the SQL allowlist or the reverse, or when storage, kind, range, options or default disagree, so the TypeScript registry and the SQL allowlist cannot drift apart.

Known deviation: the `schools_read` policy still lets students select `schools.settings`. Column privileges would break `select *` in `src/db/index.ts` and other builders that read the whole row, so the safe rule is that settings must never hold a secret. Tokens, keys and anything private stay in their own tables.

### Smart search

Cmd-K is a registry reader. Fuzzy matching is always on and free, using cmdk's built-in subsequence scorer with the label as the value and the keywords and section as keywords, so no new dependency. Settings rows show their current value and toggle in place on Enter, with the usual Undo, and rows for hidden features or scopes the caller lacks are left out.

Jev answers only on an explicit ask. When the query has three or more words an Ask row pins to the top, and `Tab` or a click sends it; Enter still runs the highlighted fuzzy row, so a typed sentence never silently costs a search. Before anything leaves the browser, tokens that match a roster or staff name are replaced with `{person1}` and resolved back locally, so Jev never sees a student's name. The server route normalizes the query and serves a repeat of the same `(school, normalized query, REGISTRY_VERSION)` from the log for free. Otherwise it calls `take_smart_search()`, which allows 50 asks per school per Pacific day, counted in the school's timezone and capped on the server, with a 3-second timeout on the Jev call, and `refund_smart_search()` returns the ask when the call fails or times out so the UI quietly falls back to fuzzy results. Jev ranks up to three candidates with probabilities, padded with fuzzy rows so there are always three, and it never writes: picking a result deep-links to the real row or opens the real form prefilled, and the teacher confirms in the real control.

### The keymap

The left hand rests on `WASD` with the thumb on Space and the pinky on Shift; the whole frequent set is reachable without moving it, and `Cmd-K` stays two-handed because it is rare. `D` means yes or forward and `A` means no or back, which matches the card's swipe and the arrow keys, gives the stronger finger to the roughly 90 percent of decisions that are approvals, and slows the riskier stroke, because a wrong Present is silent and lands in a Canvas grade while a wrong Absent is loud and self-correcting. So a clean card commits on `D`, and a flagged card (auto-closed, missing check-out, poster code, overlap) opens the credit choice instead. `N`, the arrow keys and `J`/`K` stay as silent aliases. Nobody has muscle memory yet, which is why this must land before rollout.

Review deck: `D` present, `A` absent, `W` and `S` previous and next card, `1` `2` `3` credit (scheduled, actual, custom), `Space` confirm, `Z` undo, `Shift+D` and `Shift+A` for the whole rest of this shift with one toast and one Undo, `E` and `Q` for the next and previous queue (Signups, Hour requests, Disputes), `R` open the student, `Tab` switch deck and grid. Other surfaces follow the same grammar: `W`/`S` move, `R` opens, `Space` peeks, `Q`/`E` step the period, `1 2 3` pick a view, `F` filters and `/` searches. The global keys are `Cmd-K`, `?`, `C` for a new shift, `Z` and `Shift+Z` for undo and redo across one global stack, and `G` then `T R S C U ,` for Today, Review, Signups, Calendar, Students and Settings.

The Settings page handles its own keys like a game options menu: `W`/`S` move between rows, `Q`/`E` between sections, `Space` flips a toggle, `A`/`D` step a number or cycle a select, `R` focuses the control. Because the page owns them, the global keymap must not also bind `WASD` there.

Conflict rules keep the map safe.
- Letters bind by `e.code`, so the map stays under the left hand on any layout and with Caps Lock on, while symbols such as `?` and `/` bind by `e.key`; Shift counts for letters, so `Shift+D` and `D` are different combos.
- Decide keys (`A`, `D`, `Space`, `1 2 3`, `Shift+A`, `Shift+D`) ignore `e.repeat` so a held key cannot sweep the queue, while `W` and `S` honor repeat so holding one scrolls, and a 150ms guard after each new card mounts stops a double-tapped `D` from deciding a card Pham has not seen.
- Single keys are ignored while typing in an input, textarea, select or contenteditable, during IME composition, with Alt held, and while a dialog or popover is open, except that dialog's own map; `Cmd` combos always pass.
- `G` opens a chord for 1.2 seconds, so `G S` is Signups and `S` alone is down.
- `Esc` blurs a focused field first and closes the layer on the second press, so `/`, typing, `Esc` returns to the list keys.
- In the palette typing wins, so `W A S D` are letters there; arrows, `Ctrl-N`, `Ctrl-P` and `Tab` (Ask) navigate, and digits typed in the custom-credit field are digits.

The `?` cheat sheet and every tooltip read the same keymap table, which is why a key and its hint cannot disagree, and the cheat sheet draws the left half of the keyboard with this surface's keys in ink. The Keyboard section of `DESIGN.md` is rewritten by the keymap task and replaces the old `A` attended and `N` absent flip, as ADR 0018 already anticipated.

## Consequences

Adding a feature toggle is one registry row and one SQL allowlist line, and CI fails if only one of them lands. Turning a feature off hides its nav row, palette rows, keys and student surface without deleting data, and the sender and Canvas worker honor the flag at the moment they act. Search costs nothing until Pham asks, is bounded at 50 asks per school per day, and never exposes a student's name or writes anything. The one known weakness is that students can technically select `schools.settings`, so no secret may ever be stored there. Builders who want a new single key add it to the keymap table first, and the left-hand cluster has no free letters left without a conflict review.
