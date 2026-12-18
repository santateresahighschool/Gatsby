# 0036 The mark plays once a visit as a splash; app shells stream behind it

Status: accepted (2026-12-18)

## Context

The mark loader (PR #52) showed as a centered overlay on any wait past 200ms, in front of skeletons, so it appeared before most screens and read as a delay. The teacher and student layouts awaited every read before sending a byte, so a first load showed a blank page and then everything at once. Every read began with two serial hops (the roster row, then the school row), and `getSchool` added two more (an rpc for the term id, then the term).

## Decision

- The mark plays only as a splash on the first app load of a tab (sessionStorage). An inline script hides it before first paint on every later load. It builds its four quarters once, holds briefly, and fades once the app beneath has hydrated (`SplashReady`), timed from first paint so it never adds wait beyond the build. A 6s safety lifts it regardless.
- Outside the splash there is no spinning mark: skeletons only, which fade in after 200ms.
- Teacher and student layouts check sign-in before the first byte, then stream the rest in a Suspense boundary. The teacher fallback is the shell frame with the real club name, so the console lands in place.
- `getMe` reads the roster row and its school in one embedded select; every data door uses it. The current term is computed from one `terms` read (the same rule as `current_term_id()`).
- The console's data-free pages (Today, Review, Signups, Calendar, Students) are fully prefetched on idle, so switching between them is instant. `staleTimes.dynamic` stays 0: most writes (check-in, kiosk, paper, settings) do not revalidate, so a cached dynamic page would show stale hours.

## Consequences

The critical path of a teacher load drops from four serial Supabase hops to two, and the first paint no longer waits on any data read. If `term_for()` changes, `getSchool` must change with it.
