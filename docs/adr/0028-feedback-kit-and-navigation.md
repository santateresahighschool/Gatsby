# 0028 One feedback kit: write() with a global undo stack

Date: 2026-12-18. Status: accepted.

## Context

Console actions changed React state and toasted success without reaching the database, so a refresh quietly undid them and nobody could tell what had saved. Toasts lived 4.2s against DESIGN.md's 6s, there was no failure, pending or offline state, and `⌘Z` worked only inside Review with its own private history. Every area (kiosk, review, student, scheduling, staff) is about to add real server writes, and each would otherwise invent its own feedback.

## Decision

Every save goes through `write({ label, apply, revert, commit, undoCommit, key, fail, quiet })` in `src/lib/write.ts`. It applies the change at once, toasts `label` with Undo, and calls `commit(requestId)`, a server action returning `{ ok: true } | { ok: false, error }`. `key` is required and names the one thing the write changes, typically `entity:id:field`.

Server calls on one key run one at a time in the order they were made, so an undo always waits for its commit and two edits to one field land in order; different keys run side by side. When a key goes quiet, the screen is made to match what the server confirmed: the writes on that key are rewound newest first and the confirmed ones replayed oldest first, so `apply` and `revert` always alternate and never run twice in a row. A refused write then toasts `fail` plus the reason with Retry, unless a newer write to the same key already landed and overwrote it, in which case it stays silent. Each write moves through pending, committed, undoing, undone and failed; an undo or redo whose server side already matches is skipped, so undoing a write whose commit then fails reverts once, never calls `undoCommit` and offers no Retry.

Every write carries a request id. Its replays after a dropped connection and its Retry send the same id, so server actions must be idempotent on it and a refused call must leave no trace; each undo and redo is a new intent with a new id.

Undo is one stack (cap 50) per page: the toast's Undo button, `Z` and `⌘Z` all undo the same entry, and `Shift+Z` or `⌘⇧Z` redoes. `⌘Z` respects open dialogs and popovers like every other shortcut. A new pathname empties both stacks and takes Undo and Retry off every toast, because their callbacks hold the old page's state; writes and server undos already sent still finish and still revert if refused. A write without `undoCommit` still saves but shows no Undo, because an undo that never reaches the database would be the same lie this ADR removes. The old `toast(text, undo)` call keeps working and joins the stack, so existing screens get `⌘Z` before their writes move onto `write()`.

While the browser is offline, server calls wait and send in the order they were made on reconnect, and one that drops mid-flight goes back in its place rather than at the end; any that fail then revert one by one with their own error toast. The console shows "Saving" only after 200ms and for at least 400ms, "Saved" for 2s on the desktop rail, and "Offline, N waiting" when it applies. Leaving the page with unsent writes asks first.

Toasts live 6s (errors 10s, "Nothing to undo" 2s), stack at most three, pause on hover or focus, and swipe down to dismiss on phones. Motion durations come from three tokens, `--dur-1/2/3`, which the default transition also uses.

## Consequences

Areas move their saves onto `write()` with a real server action; until then the store's local-only actions in `src/features/teacher/store.tsx` still toast success for changes that do not persist. The undo stack lives in memory, so it ends with the page, which DESIGN.md already promises. The offline queue is in memory too, so closing the tab with writes waiting loses them, which is why the leave prompt exists.
