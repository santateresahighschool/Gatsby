# 0079 The teacher who pasted the Canvas token holds the connection, picks the assignment and decides who sends grades

Status: accepted, 2026-12-19. Extends 0056 (any admin could connect) and 0078.

## Decision

The person who connects Canvas is its holder (`school_canvas.connected_by`). Only the holder pastes a token, reconnects, disconnects, picks the Canvas assignment grades go to, and lets other admins send grades. Another admin who opens the Canvas panel sees who connected it and whether they may send grades, with no form and no token. A connection whose holder has left (`connected_by` null) can be taken over by any admin.

The pick is `school_canvas.target_assignment_id` and `target_assignment_name`. The server lists the course's assignments with the saved token (ADR 0078), the holder chooses one, and the server reads the name back from that list before saving, so the browser never supplies a name. Reconnecting to the same course keeps the pick; a different course clears it.

Sending is a grant: `school_canvas_senders` holds the admins the holder allowed, never readable by a signed-in role. `can_send_canvas_grades()` is true for the holder and for a granted admin, and is the one check a grade-sending screen makes. `canvas_access()` returns everything the panel needs in one read (holder, target, who may send, and for the holder the other active admins) and never the token. Disconnecting deletes the grants with the token.

Codes: `not_token_holder`, `not_connected`, `bad_assignment`, `bad_sender`, plus `not_an_admin`.

## Consequences

- Picking records where grades will go; it writes nothing to Canvas. ADR 0019 still rules what may be sent: Gatsby writes only assignments it created itself and never the hand-graded Semester 1 "Hours Tracking", so the sending step must refuse a pick that names that assignment, and the picker will need to say so once sending is built.
- The batch functions of ADR 0019 are not gated on `can_send_canvas_grades()` yet because no screen calls them; the screen that does must.
- If the holder's account is removed the connection stays and any admin may take it over, rather than locking the school out of Canvas.

## Supersedes

Nothing.
