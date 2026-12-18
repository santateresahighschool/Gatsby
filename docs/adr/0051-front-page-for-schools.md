# 0051 Front page is for schools, with a live console and one section per feature

Status: accepted, 2026-12-18. Supersedes 0046 and the party framing of 0038.

## Decision

The hero says "Student body software for schools." with one sentence naming sign-ups, QR check-in, volunteer hours and Canvas grades, and no party language remains anywhere on the page, including the "Why Gatsby?" note. The console picture is replaced by a light live copy (`console-demo.tsx`) over the made-up data of `console-fixture.ts`, with Signups, Review and Students screens, an openable shift and Present or Absent decisions with Undo. It mounts only near the viewport and, while the visitor scrolls, tilts flat and grows about 38%; reduced motion skips both.

The logo wall is one color belt that drifts left to right, paused under reduced motion, with Canvas by Instructure's own logo (used with Instructure's permission) among the marks and one line under it, "and everything your student body runs on". The six-card grid becomes eight sections (sign-ups, texts, scanning, review, student portal, grades, staff duties and stipends, free for students) each with a vignette and a walk-through. Vignettes run 12-second loops where one element moves at a time, and the QR is a decorative pattern with no valid code. Violet appears twice on the whole page, on the New shift button and the portal's goal bar.

## Why

The owner found the page unclear about who it is for, too busy in its pictures, and too shallow about what each feature does.

## Follow-up, 2026-12-18

The logo belt becomes a static, centered wall of marks that wraps into centered rows, desaturated to about half their color, with the caption centered under it; this supersedes the belt paragraph above. At full size the console grows past the content column by about a quarter (at most the viewport less 48px), rendered at its real layout size so text stays crisp, and its tilt and growth are a CSS scroll-driven animation, so there is no JavaScript scroll handler and no jump on load. The demo sidebar shows the full console nav in the real rail's order and icons, with only Signups, Review and Students wired. The texts picture is a messages-app phone drawn in HTML, CSS and SVG. The demo's Present and Absent decisions stay local on purpose, an exception to AGENTS rules 3 and 21, because nothing in the demo reaches a server.
