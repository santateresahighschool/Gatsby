# 0059 Review decisions are staged, then confirmed once, and confirmed marks are final

Status: accepted, 2026-12-18.

## Decision

In Review a swipe, a key or a grid tap only stages a decision on the screen; nothing is written until the teacher presses Confirm on the last-look sheet, which opens by itself after the final card. The sheet is a bottom sheet on a phone and a 440px centered panel on a desktop. It lists the absences first with a one-tap Present and Absent toggle on each, folds the present ones behind a count, and shows the totals. Confirm sends two batches through `write()` to the existing `bulk_review` RPC (one for present, one for absent, each claimed by its batch id so a replay does nothing twice), then the sheet slides off and the screen dissolves, in under a second, to "All caught up." Reduced motion shortens this to a plain fade. A row the server refuses stays in Review with one line saying how many. Back (`W`, or the Back link on the card) steps the staged deck one card back before Confirm, and Esc or "Back to cards" closes the sheet. `D` and the right arrow mark Present, `A` and the left arrow mark Absent, and `Enter` confirms the sheet.

Once Confirm is pressed the marks are final. There is no Undo toast and `⌘Z` does nothing for them. This supersedes the "every write with an inverse gets Undo" rule in `DESIGN.md` for Review only; every other surface keeps it. It also retires the Review lines of ADR 0025's keymap for `S` (next card), `Z` (undo), `Space` (confirm) and `Shift+D`/`Shift+A` (the rest of the shift), none of which is bound now. The rest of that keymap stands.

## Why

An Undo toast after every swipe made each card a write plus a promise, and a teacher flicking through thirty cards could not tell which ones were still revocable. Staging gives the safety net before the write, where a mistake costs one tap on the sheet, and makes the write itself one call per side, so hours and the Canvas queue never see a mark that was reversed a second later.

## Consequences

Closing the tab mid-deck loses only unconfirmed decisions, and the queue is intact on return. A wrong confirmed mark is fixed from the student's page, as any hours correction is. `bulk_review` accepts at most 500 ids per call, so a queue larger than that needs chunking. If the device is offline, Confirm waits in the outbox under "Offline, 3 waiting" with the spinner on the sheet until it flushes.
