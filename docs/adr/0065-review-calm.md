# 0065 Review is calm: a tall card, one small Undo, a quiet Grid, and a done state that settles

Status: accepted, 2026-12-18. Refines ADR 0059; the staged-then-confirmed flow and final marks stand.

## Decision

On a phone the Review title row carries the Deck and Grid switch at its right edge, with nothing between it and the card. The card runs from under the header to just above the bottom nav, its name and hours on one top row (hours at the right), the shift and times beneath, and the rest left white. There is no "Absent" or "Present" hint under it. A single small Undo sits at the bottom left, beside the quiet "n of N" at the bottom right; it steps back one staged card and can be pressed again for the one before, and it is hidden when there is nothing to undo. Nothing on Review is a toast or a popup apart from the last-look sheet and the one line that says some rows could not be saved.

Grid lays its chips on a grid that wraps (two across on a phone, as many as fit on a desktop) so nothing clips at 360 or 390, each chip holding a state mark, the name and the hours and no grade. A shift's heading shares the chips' left edge with its date beside it and its count and chevron at the right, with no band. The count of rows left and Confirm live in a bar under the list, not floating over it, and the list stops short of the bottom nav.

After Confirm succeeds the sheet slides off, the screen behind it fades and rises 12px away in 300ms, and the done state settles in: a check, "All caught up", "21 present, 4 absent" and the Today button, each rising 12px and fading in over 350ms with the next one 40ms behind (a plain 120ms fade under reduced motion). The violet wash is gone. The last-look sheet title is the count ("25 marked") since its button already says Confirm.

## Why

Josh read the phone screens as crowded: three stacked toasts, a band holding the count, a short card with hint words under it. Everything that had a job kept its job and moved to a corner or lost its words, and the finishing moment takes its cue from the way Google's own confirmations settle, in Gatsby's restrained look, using only transform and opacity.

## Consequences

`ViewHeader` takes `switcherTop` for any view that wants its switch on the title row. The 400ms settle is longer than the 200ms the rest of the app uses, on purpose: it happens once per review session. Persistence is unchanged: Confirm calls `bulk_review` through `confirmReview`, and a row the server refuses stays in Review.
