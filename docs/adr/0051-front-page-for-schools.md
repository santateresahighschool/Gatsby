# 0051 Front page is for schools, with a live console and one section per feature

Status: accepted, 2026-12-18. Supersedes 0046 and the party framing of 0038.

## Decision

The hero says "Student body software for schools." with one sentence naming sign-ups, QR check-in, volunteer hours and Canvas grades, and no party language remains anywhere on the page, including the "Why Gatsby?" note. The console picture is replaced by a light live copy (`console-demo.tsx`) over the made-up data of `console-fixture.ts`, with Signups, Review and Students screens, an openable shift and Present or Absent decisions with Undo. It mounts only near the viewport and, while the visitor scrolls, tilts flat and grows about 38%; reduced motion skips both.

The logo wall is one color belt that drifts left to right, paused under reduced motion, with Canvas by Instructure's own logo (used with Instructure's permission) among the marks and one line under it, "and everything your student body runs on". The six-card grid becomes eight sections (sign-ups, texts, scanning, review, student portal, grades, staff duties and stipends, free for students) each with a vignette and a walk-through. Vignettes run 12-second loops where one element moves at a time, and the QR is a decorative pattern with no valid code. Violet appears twice on the whole page, on the New shift button and the portal's goal bar.

## Why

The owner found the page unclear about who it is for, too busy in its pictures, and too shallow about what each feature does.
