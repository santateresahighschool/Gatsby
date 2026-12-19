# 0081 The mark is a two-piece S, and its animations close the two pieces together

Status: accepted, 2026-12-19. Supersedes the mark itself in 0031; the wordmark type, colors and icon rules there stand.

## Context

Someone else owns the old symmetric mark, so Gatsby needs its own. Josh drew the new one: a black, rounded, two-piece S whose upper piece has a flat top slanting down to the left and whose lower piece has a flat bottom, with a wavy gap between them.

## Decision

The mark is two hand-built cubic paths, `MARK_TOP` and `MARK_BOTTOM` in `src/ui/wordmark.tsx`, on a 0 0 100 100 box in `currentColor`. It matches the drawing's silhouette to about 99% overlap. Every icon (`icon.svg`, `favicon.ico`, apple-touch, 192, 512 and maskable 512) is still generated from it by `node scripts/icons.mjs`. Because the mark is now square rather than wide, the favicon and `icon.svg` keep 16% margin so it reads at 16px, the app icons 26%, and the maskable icon keeps 30% so it stays inside the safe circle. The service worker's cache name moves to v2 so returning installs fetch the new icon.

The loader and the splash no longer build the mark in four quarters. The upper piece eases in from the upper left and the lower piece from the lower right, so they close along the wavy gap. The splash plays this once in about 300ms, and reduced motion keeps the pulse. The safety section's padlock keeps its hinged shackle, which is now seated in the flat top of the upper piece.

## Consequences

Places outside this repo that carry the old mark, such as Google OAuth consent branding, Supabase email templates and social profiles, have to be changed by hand.
