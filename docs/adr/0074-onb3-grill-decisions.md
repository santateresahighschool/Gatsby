# 0074 The onb3 run: Mr. Pham end to end, and the decisions that shape it

Status: accepted, 2026-12-19.

## Decision

The goal is that a new ASB adviser who lives in Sheets, Forms or SignUp.com moves into Gatsby in one sitting and has the student body signed up the next day, with Mr. Pham as customer zero and the cut line at the first school week of January. The twelve known prod bugs ship first as small PRs while diagnose and design work runs beside them.

Roster comes from a Canvas pull first, then the join link, which asks name (filled from Google), grade, period, self-reported groups, and a skippable phone so that 100 students joining at once never stall. Groups are adviser-made tags, several per student, picked at join and confirmed by the adviser, and filters, assignments and Review all work by group. Staff live on one People page with Students and Staff tabs and the same importer, and shifts can be assigned to staff.

Canvas is connected only by the teacher who holds the token, who also picks the target assignment and may grant an admin the ability to send grades; the token stays encrypted and is never shown. Assignments go to people or groups, are answered in the app or by text reply (Yes, No, Maybe), and are reminded one hour before and at the start; there are no AI suggestions yet. Check-in without a QR code uses a per-shift food picture word shown on the adviser's screen, which the student taps out of four.

Hours can be set to any value or added, with an optional reason on every change, shown to the student and kept in history; swiping up or pressing W in Review opens it. The calendar swipes by week, shows a Today pill only when the view is away from this week, and greys past shifts with their done counts.

First run is a separate sandbox school full of fake data with a "Start my real school" exit, and a required tour of about six do-the-task steps that pauses on stray clicks instead of ending. Import maps columns by rules first, lets Jev label only the leftovers, and ends on one preview screen. Paper sign-in uses a bundled handwritten sample with a scripted read now and real vision later. The desktop right rail is an open ideation lane that may hold several things, such as context for the selection, live activity and help.

The run itself uses lanes that own folders, with shared files (schema, nav, tokens) owned by one lane. Work ships as one small PR per idea or bug, an Opus reviewer checks each against its spec and a screenshot before a single merger lands green PRs in order, and prod redeploys about every ten merges. Additive migrations ship without asking while destructive ones wait for the owner, and real texts go only to the test phone until the owner says go. Standing hunters each take one lens (phone sizes, flows, bad network, 100 concurrent joins, Windows keys, empty and overfull data) and write to one ledger, and ideators hunt for delight and power moves, which get built.

## Why

The owner wants the adviser's whole journey working before students are shown the site, and wants throughput through small reviewed PRs rather than a few large ones, so the decisions are recorded once for every lane to read.
