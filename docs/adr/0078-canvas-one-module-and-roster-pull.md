# 0078 Canvas is read from one server module, and the roster pull is the zero-typing path into students

Status: accepted, 2026-12-19. Extends 0056 and 0067.

## Decision

All reads of Canvas with a school's saved token live in one server module, `src/features/canvas/api.ts`. It opens the sealed token (ADR 0056) for the length of one request, calls Canvas read-only, and returns only the data asked for, never the token. The token is read through `getSealedCanvas` in `src/db/school-canvas.ts` with the service role, since the signed-in role has no grant on the column. The module repeats the address rules of ADR 0056 on every request: a public https host, an address that resolves to no private range, no redirects, an eight second limit, and next-page links followed only on the same host.

The roster pull reads the connected course's active students with their email and section, and its sections. A section name becomes a period ("P-LEADERSHIP: SOCIAL & CIVIC - Y1140XX - PHAM - Period 05" reads "Period 5, Leadership: social & civic"). Canvas has no grade level, so the grade column stays empty and ADR 0067 applies: the student lands without a grade and picks it at the join link. Any admin may pull, because the pull only feeds the same import preview and Undo as a pasted file; the token holder alone connects (decided in the Canvas connect PR).

The pull sits on the import page as "Pull students from Canvas" when a course is connected, and as a link to Settings when not. With more than one section it asks which sections to bring (all on to start), then drops into the existing column check with the Canvas rows as the file. Names and emails pass through to the browser and the import RPC and are stored nowhere else (ADR 0041). Period is shown in the preview and is not stored until groups land.

## Supersedes

Nothing.
