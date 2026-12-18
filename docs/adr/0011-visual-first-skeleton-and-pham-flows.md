# 0011 Visual-first skeleton, and the teacher flows that matter most

Status: accepted, 2026-12-18. Decided in a grilling session.

## Build shape

The first deploy is every screen built from `DESIGN.md`, reading seeded demo data from a real Supabase project on the STHS account, deployed to Vercel on the STHS account and installable from Safari as a home-screen app. Real Google sign-in and writes are added one flow at a time behind screens that already look right.

- Next.js App Router, server-first, hover prefetch and React view transitions between pages.
- Motion is native CSS plus Vaul drawers. No animation library.
- Components are shadcn copied in and fully restyled to `DESIGN.md` before any screen uses them.
- Feature folders: `app/(student)`, `app/(teacher)`, `app/kiosk`, `features/<domain>`, `ui/`, `db/`.
- CI blocks a merge on typecheck, lint and build. Phone and laptop screenshots and the speed budget (largest paint under 1.5 seconds on a mid-range phone over 4G, under 150KB of JavaScript per student page) post as advisory.
- The look starts from the old Gatsby light skin (white page, spaced Futura wordmark, muted violet), which the owner likes, and the layout and interaction model come from Linear on web and mobile.

## Teacher flows, in priority order

1. Create events and shifts on a calendar quickly, including recurring ones, and turn on QR check-in for any shift.
2. QR in and out. The kiosk code rotates every 30 seconds so a screenshot is stale before it can be shared. A printed poster gets a fixed code that only works inside the shift's time window.
3. Open any student and edit their hours directly. Each edit writes a ledger entry with a reason, so nothing is lost.
4. The review deck. Sit down, open Gatsby and swipe through one card at a time (right means present or approved, left means absent or rejected), or flip a whole shift into a grid and confirm everyone at once.
5. Push hours to Canvas. A service-hours assignment's grade updates automatically whenever a student's credited hours change, using the Canvas submissions API. This is a candidate pending a feasibility check with the school's Canvas permissions.

## Student phone

Three tabs (shifts, hours, leaderboard) in a bottom bar, with lots of whitespace, actions in reach of the right thumb and details in drawers, modelled on the Linear mobile app rather than a shrunken desktop.
