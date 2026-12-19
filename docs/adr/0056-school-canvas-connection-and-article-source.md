# 0056 A school connects its Canvas course in onboarding, and remembers the article it came from

Status: accepted, 2026-12-18.

## Decision

An admin connects one Canvas course from the first-run checklist or from Settings. The panel is a numbered walkthrough for making an access token in Canvas (Account, Settings, Approved Integrations, New Access Token, Generate Token, copy it once) and two fields: the token and the course address. ADR 0012 says what the token is for: per-term hours assignments in the course's Hours group, which Gatsby creates and then writes only itself. Connecting writes nothing to Canvas, and nothing is written until the school turns on sync.

The server action `connectCanvas` checks the token before saving it with one read, `GET /api/v1/courses/<id>?include[]=permissions`, the same call the worker will use. It must be accepted, the course must exist and the token's owner must be able to manage grades in it. Each failure maps to one plain sentence that names the fix (`CANVAS_COPY` in `src/features/canvas/check.ts`) and marks the field to correct. The check is read-only.

The Canvas address is the one place a user hands the server a URL to call, so it is held to these rules: https only, a public hostname with at least one dot, no IP literal, port or credentials, and none of the internal suffixes `localhost`, `local`, `internal`, `lan`, `home`, `corp`, `intranet`. The fetch does not follow redirects and gives up after eight seconds. SQL enforces https and a plain hostname again, so a row cannot hold a path, port or credentials.

The token is sealed before it reaches the database, with AES-256-GCM under a key derived from the server's service role secret, so a database dump alone holds no usable token. The table `school_canvas` is granted to signed-in users column by column and `token_sealed` is not among the columns: an admin's browser reads which course is connected and when, and the token never goes back to the client after the save. Only the service role reads it, for the future Canvas worker. Disconnecting deletes the row and the sealed token with it, so it has no Undo; reconnecting needs a new token. Rotating the service role secret makes every sealed token unreadable, so a rotation is followed by asking admins to reconnect.

`save_school_canvas` and `remove_school_canvas` are definer RPCs that only an admin may call (`not_an_admin`) and raise `bad_canvas_url` and `bad_course` in migration `20270109140000_school_canvas_and_source.sql`.

The same migration adds `schools.source`, the short slug of the article a school came from. Articles link to `/start?from=<slug>`, sign-in carries it through, and `set_school_source` records it once when the school starts; a failure or an unknown shape is ignored because it never decides anything.

The first-run checklist grows from three steps to five: Student link (the join link and QR, done when one student has signed in) and Connect Canvas (done when the row exists).

## Supersedes

Nothing.
