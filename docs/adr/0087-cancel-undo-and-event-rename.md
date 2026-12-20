# 0087 Cancelling a shift has Undo, and a shift's title renames its event

Status: accepted, 2026-12-19.

## Context

Cancelling a shift removed its students and queued a "your shift is cancelled" text six seconds later, and the toast offered no Undo even though `undo_batch` already knew how to reverse a `cancel_shift` batch. That reversal also queued a "shift changed" text when the shift was in the future, so a quick undo would have sent students two wrong texts. Separately, the edit form refused a new title whenever the shift's event had other shifts, because the title lives on the event and `edit_shifts` only renamed a one-shift event.

## Decision

The cancel toast gets Undo, the same server undo every other batch uses, and Postgres keeps the texts honest. `cancel_shift` queues its texts to send 2 minutes later, the same settle a schedule change already uses, so an Undo inside that window catches them. `undo_batch` on a `cancel_shift` batch puts the shift and its students back as before, marks the batch's still-queued `shift_cancelled` texts `canceled` with the error `undone`, and queues nothing new: if a text already went out, the students are back on the shift without a second text, which is the simplest rule that never sends a wrong one, and the adviser who undoes late can tell them directly.

A title belongs to its event, so a new title in the edit form renames the event, and with it every shift of the event; the form says "Renames every shift of this event." under the fields when that will happen, and the calendar shows the new title on all of them at once. Undo of the edit puts the old event title back. `edit_shifts` reads the title from the item's `title` key, and the old `title_if_single` key is still read until the app that sends `title` is deployed.

## Consequences

A cancel text now reaches students about 2 minutes after the cancel instead of seconds. Giving one shift its own title would need a per-shift title column, which nothing asks for yet. The migration is `20270126100000_cancel_undo_event_rename.sql`, and `supabase/tests/shift_roles.sql` and `supabase/tests/schedule.sql` cover both halves.
