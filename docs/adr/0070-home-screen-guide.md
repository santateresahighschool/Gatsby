# 0070 A drawn Home Screen guide, and the install line is for students only

Status: accepted (2026-12-18). Amends the install line in ADR 0069.

## Context

ADR 0069 put one closable line in the student header for iPhone Safari that said only "Tap Share, then Add to Home Screen", and staff on the duty pages saw it too because they share that header. On iOS 26 Safari the Share button hides behind the three dots, so the line no longer described the real taps, and students in iPhone Chrome or on Android saw nothing at all.

## Decision

- /docs/home-screen is a permanent docs page with our own drawn steps, one set of tabs for iPhone Safari, iPhone Chrome and Android Chrome, opening on the visitor's device. Each set ends with signing in once more inside the app with the email code, since the saved app keeps its own cookies. The teacher onboarding checklist links here.
- The install line opens that page, shows only on the student screens (not the staff duty pages), and covers iPhone Safari, iPhone Chrome and Android Chrome. In-app browsers, other Android browsers and the installed app never see it.
- Drawings label only the thing to tap and leave the rest as grey bars, so a reordered menu does not make them wrong.

## Consequences

When Apple or Google move a button, the steps and drawings in src/features/docs change together, and a test keeps one drawing per step.
