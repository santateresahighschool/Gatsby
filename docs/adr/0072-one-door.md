# 0072 One door: every public call to action is "Sign in"

Status: accepted, 2026-12-18

## Context

The front page had "Get started" beside "Sign in", plus "Book a call with Antiwhisper". A student, teacher or adviser could not tell which button was theirs, and picking the wrong one gave no way to recover.

## Decision

Every public button says "Sign in" and goes to /sign-in; the only other way in is "Email us" (hello@ourgatsby.com). The app decides what happens after sign-in. A member lands on their home. A sign-in with no school lands on /not-on-roster, which tells students and teachers to open their adviser's invite link or QR code, offers "Start your school" to a school address no school holds, and offers "Use your school email" to a personal address. A `/start` link is honored only for a sign-in with no school or an admin; anyone else goes home. "Made by Antiwhisper" stays only as a small footer link.

## Consequences

Guide pages lose the `?from=` attribution on new schools. There is no typed join code yet, so the invite link or QR is the only way onto a school for students and teachers.
