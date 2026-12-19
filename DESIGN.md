# Gatsby design contract

Every screen is built from this file. If a token you need is missing, add it here in the same PR instead of inventing a one-off. The Linear-derived principles and tokens are explained in ADR 0010, and the Canon below, distilled from three design books, is explained in ADR 0018; where the two ever disagree the Canon wins, because it is about people and the Linear rules are about pixels.

## Index

Read only the section your task needs; `sed -n '/^## Review gate/,/^## Taste log/p' DESIGN.md` pulls one.

- [Principles](#principles-taken-from-how-linear-works): what is loud and what is quiet.
- [Tokens](#tokens): color, type, spacing, radius and motion scales.
- [Brand](#brand): the mark and wordmark.
- [Layout](#layout): teacher desktop and phone shells.
- [Keyboard](#keyboard-teacher): teacher shortcuts.
- [Copy](#copy): write states, toasts, Undo and error wording.
- [Canon](#canon): the three-book UI, UX and philosophy checks.
- [Review gate](#review-gate): the reviewer's checklist for any screen.
- [Taste log](#taste-log): Josh's dated corrections.

## Principles, taken from how Linear works

- The work wins. Shifts, hours and the signups table are loud; navigation, headers and chrome sit a few notches quieter.
- Structure is felt, not seen. Group with spacing and alignment. Hairlines are for tables and lists only, and nothing gets a box just to look organized.
- Few icons, small and unboxed. An icon has to help someone scan, such as a status dot, or it goes. Buttons are words.
- Actions live in the same place on every view, and anything you can click you can also reach from the command palette and, for the frequent ones, a single key.
- Every write is optimistic, and any write with an inverse gets Undo in a toast that lives for 6 seconds, and `⌘Z` undoes the last write for as long as the page is open. There is no "are you sure" except for permanent delete, and the one exception to Undo is Review: its marks are staged while you swipe and final once you press Confirm, with no Undo toast and no `⌘Z` after that (ADR 0059). Anything that leaves the building and cannot be pulled back, which today means a text going out or a grade being pushed to Canvas, waits in an outbox for those same 6 seconds with Undo before it is sent, so the safety net is time rather than a dialog.
- Writes come in three classes that decide what happens offline. Class A, capacity or ledger writes by students and staff (sign up, drop, claim, check-in, hour request), is disabled offline with "Offline" on the button, because the database must decide. Class B, a teacher's decision on rows that already exist (review, attendance, kiosk door scans), queues in order as "Offline, N waiting" and flushes on reconnect, and any row the server refuses comes back to its queue. Class C, personal preferences, saves locally first and syncs later. Nothing ever says "Saved" before the server has.
- Violet means state (selected, checked in, focus, the primary action) and never decoration. If a screen has more than two violet things that are not state, remove some. Color is never the only carrier of a state either, so every colored status also has a word or a shape, which matters for color-blind students and for a kiosk screen washed out by gym lights.

## Tokens

Color is computed in OKLCH from a warm-neutral base, one accent and a contrast level, so a high-contrast mode is the same theme with contrast turned up.

| Token | Value | Role |
|---|---|---|
| `--bg` | `oklch(0.995 0.002 85)` | page |
| `--panel` | `oklch(0.978 0.003 85)` | sidebar, peek panel, drawers |
| `--line` | `oklch(0.925 0.004 85)` | hairlines, about 7% from the surface |
| `--ink` | `oklch(0.22 0.01 285)` | primary text |
| `--ink-2` | `oklch(0.50 0.01 285)` | secondary text |
| `--ink-3` | `oklch(0.66 0.008 285)` | placeholders, disabled, shortcut hints |
| `--accent` | `oklch(0.50 0.13 290)` | muted violet, state only |
| `--accent-wash` | `oklch(0.965 0.02 290)` | selected rows, success fill |
| `--ok` | `oklch(0.58 0.12 155)` | checked out, credited |
| `--warn` | `oklch(0.70 0.13 75)` | waitlist, needs review |
| `--bad` | `oklch(0.56 0.17 25)` | removed, expired |

Type is Inter Display for titles (weight 600, letter-spacing -0.015em) and Inter for everything else, in a closed set of sizes: 11 for keys and badges, 12 for secondary, 13 for desktop body on a 20px line, 15 and 17 for phone secondary text and row titles, 16 for phone body (which also stops iOS from zooming into inputs), 20 and 22 for display and page titles, 28 for phone titles, and 40 and 56 for the kiosk code and the Hours total only. Numbers use tabular figures wherever hours, counts or ranks appear, and emphasis is weight 500. The 14, 18 and 30 still in the code are drift and go when their file is next touched.

## Brand

The brand is the mark (`src/ui/wordmark.tsx`, a two-piece S on a 100 by 100 box, ADR 0081) beside "Gatsby" in Inter semibold at -0.025em tracking, in ink on light surfaces and white on dark ones, with the mark at 0.8em centered on the cap height of the word rather than on its line box. In the console sidebar the mark sits in the icon column beside the workspace name. The favicon and `icon.svg` are the mark with 16 percent margin and the app icons with 26 percent (30 on the maskable one), in black on white, plus `public/icon.svg`, which turns white in dark mode, and all of them are generated by `node scripts/icons.mjs`. The public front page (ADR 0051) has a 64px header with a hairline under it, the wordmark at 28px at left and Pricing, Articles and Sign in at right; a hero of "Manage your" over a rotating word, student body, ASB and school staff, at 112px (up to 64px on phones, shrinking so the widest word fits) in Inter medium, with the three words stacked in one grid cell so nothing shifts, each fading and sliding 0.15em in a 9-second CSS loop (static "student body" under reduced motion) and the h1 carrying one stable aria-label, then one sentence that names the reader (ASB advisors), and two 44px pills, Get started and Book a call with Antiwhisper (the Cal.com link, ADR 0052), on one left edge and wrapping on phones, with "Free during the beta" quietly under them; a live console demo (`console-demo.tsx`), rendered on the server so it is whole at first paint and sitting still while it overflows the column by about a quarter (ADR 0068), showing the full console nav with three screens wired; a wall of official marks at half saturation, centered on desktop with "and everything your student body runs on" under it and, on phones, four of them (Microsoft, Canvas, Stanford, Berkeley) in a two-column block with a quiet "See all partners" link that opens the rest in place; the three pricing tiers from `/pricing` under a "Pricing" heading, so the price is seen before the features; seven feature sections, each with a built 12-second vignette or, for texts, a messages-app phone, and one or two short sentences, with no step lists, the Canvas one saying plainly that it connects and does only what the school switches on; a safety block anchored by the mark drawn as a padlock, its shackle seated in the flat top of the upper piece, which lifts and drops once in view and on hover (still under reduced motion, closed at first paint), over three panel boxes on encryption, per-school access and the student data commitments, naming no vendor; and a mega footer with the closing line and both pills centered, one row of every public link with the "Why Gatsby?" popover and "Made by Antiwhisper", and an oversized grey-gradient "Gatsby" cropped by the bottom edge. Other public pages keep the small footer. `/pricing` (ADR 0052) shares the header and footer: a 64px "Pricing" heading and three columns, Students at $0 free forever, a dark featured Limited beta card where schools join free, and District with Contact us, and no list price anywhere. Sign-in is its own split-screen page at `/sign-in`, after Supabase's: logo, "Welcome back", Google, an "or" divider and the email code in a 340px form on the left two fifths, and a quiet panel of fictional product pieces on the right that phones never see, with every control a 40px pill of one shared width with 44px tap areas. The page never names a customer school or a competitor. ADR 0031, ADR 0034, ADR 0038 and ADR 0046 record this.

Spacing is a 4px grid using 4, 8, 12, 16, 24, 32 and 48, plus 2 and 6 inside dense controls such as chip padding and icon gaps, 20 as the phone page gutter, and larger multiples of 16 only for page-level padding. `npm run check:tokens` holds type, spacing, raw colors and motion durations to this file with a ratchet, so a file's drift can only go down, and a line that must break the scale carries `// token-ok: <why>`. Desktop rows are 36px in lists, 32px in dense tables and 28px in the sidebar, and phone touch targets are at least 44px. Radius is 6px on controls, 8px on menus and 12px on drawers and dialogs. Icons are Lucide at 15px on desktop and 20px on phones with a 1.5px stroke.

Motion runs 120 to 200ms on `cubic-bezier(0.23, 1, 0.32, 1)`, animating only transform and opacity, and every duration comes from the tokens `--dur-1` (120ms), `--dur-2` (160ms) and `--dur-3` (200ms) in `globals.css`, which a bare `transition-*` utility already uses, so no component writes its own `duration-*`; things appear with `.enter-fade` or `.enter-up` (a 6px rise) and leave with `.exit-fade`. Keyboard-triggered actions such as the palette and J or K never animate. Everything respects `prefers-reduced-motion`. A spinner appears only after 200ms and then stays at least 400ms.

Focus is a 2px accent ring offset by 2px, on `:focus-visible` only.

## Layout

- Teacher desktop: a 224px quiet sidebar, a 44px header holding the view title, filter chips and the display-options button in fixed positions, the view itself, and a 400px peek panel that opens as an in-flow column on the right, so the list narrows beside it and scrolls sideways instead of clipping.
- Student phone: a bottom tab bar with Shifts, Hours and Leaderboard padded by `env(safe-area-inset-bottom)`, primary actions in a sticky footer in the thumb zone, and details in bottom drawers rather than modals.
- Kiosk: full screen, with the shift name and a live checked-in counter at the top and the rotating code taking about 60% of the height. The rest of the screen stays empty: the QR, one thin time bar and a quiet menu. Exiting is a menu item that asks for the teacher PIN, and a long press on the title still does the same.

## Keyboard (teacher)

`⌘K` palette, `C` create shift, `F` filter, `/` search, `J` and `K` move, `X` select, `Shift`-click to select a range, `Space` peek, `Enter` open, `Esc` back one layer, `?` shortcut sheet. Tooltips show the key.

Review and triage are built to run with the left hand resting on `WASD` and the right hand free for the mouse, the way Mr. Pham plays games, so the frequent decisions in a queue sit under that hand and on `1`, `2` and `3` rather than spread across the keyboard, with `D` marking present, `A` marking absent, `W` (Back) stepping the deck back one card before Confirm, and `Enter` confirming the sheet. The full map is owned by ADR 0025, and until it lands no builder binds a new single letter in the left-hand cluster without adding it there.

## Copy

Every save goes through `write()` in `src/lib/write.ts` (ADR 0028), so done, pending, failed and offline look the same everywhere: the change shows at once with an Undo toast (Review marks are the one exception, ADR 0059), a quiet "Saving" appears only when the server is slow, a refusal puts the old value back and says why with Retry, and offline writes wait in order under "Offline, 3 waiting". Empty states are one line plus the action and its key ("No shifts yet. Press C."), drawn with `Empty` from `src/ui/feedback.tsx`. Errors name the problem and the fix ("This code expired. Scan the screen again."). Never "Access denied", never an illustration, never helper paragraphs. The one sanctioned piece of explanation is on the signed-out front page, which carries a single plain sentence saying what Gatsby does, because a first-time visitor has no other way to learn it.

Texts start with `Gatsby:`, carry no links, name the shift, the place and the time in that order, and end with the one reply that does something ("Gatsby: Afterschool Help, room 104, today 3:00. Reply C to cancel.").

## Canon

Three books sit under every screen. Refactoring UI by Adam Wathan and Steve Schoger is the UI book, because it is written for developers who have to make the call on a Tuesday without a designer in the room. Don't Make Me Think by Steve Krug is the UX book, because Gatsby's students and Mr. Pham are exactly the hurried, scanning, task-driven people it was written about. The Design of Everyday Things by Don Norman is the philosophy book, because Gatsby is a thing used in a hallway, a gym and a classroom between bells, and Norman's whole argument is about objects that explain themselves in the moment of use. Rationale and sources are in ADR 0018. Each principle below is stated in the book's terms, then turned into the Gatsby rule it forces, with the surface where it bites.

### UI, from Refactoring UI

- Start with a feature, not a layout. Nobody designs "the console"; a builder designs "approve Maya's 2 hours" and lets the shell grow around finished features, so a new screen begins as the one task it serves drawn at full fidelity, and the sidebar entry comes last.
- Not all elements are equal, and you emphasize by de-emphasizing. On the student Hours tab the total is the one loud number and the goal, the breakdown and the Canvas sync time drop to `--ink-2` or `--ink-3`, rather than the total being made bigger and bolder until it shouts over everything else.
- Labels are a last resort. A value that explains itself shows alone, so a shift row reads "Tue 3:00–5:00 · 4 of 6" and never "Time: Tue 3:00–5:00, Capacity: 4/6", and a label survives only where the value is genuinely ambiguous, such as two times on the kiosk that could be start or end.
- Separate visual hierarchy from document hierarchy. An `h1` is not automatically the biggest thing; on the kiosk the rotating code is the largest element on the screen while the shift name, which is the heading, sits small at the top.
- Size is not everything, so balance weight and contrast. Secondary text gets lighter color before it gets smaller, and on a phone in sunlight nothing that matters goes below 16px; it goes quieter instead.
- Establish a spacing and sizing system, then start with too much white space and remove it. The 4px scale in Tokens is the only spacing there is, and a new layout begins with generous gaps that are tightened until it feels right, never the reverse.
- You do not have to fill the whole screen. Pham's desktop forms (grant hours, create shift) stay at a readable column width in the center or the peek panel instead of stretching inputs across a 27-inch display.
- Define your shades up front and do not rely on color alone. The tokens table is the whole palette, a status is a dot plus a word, and nobody computes a color in a component.
- Use fewer borders. Separation comes from spacing, a background shift between `--bg` and `--panel`, or a hairline in a table, which is the Linear rule restated, and a card with a border inside a panel with a border is always wrong.
- Do not overlook empty states. The first thing Pham sees in January is an empty review queue and the first thing a new student sees is zero hours, so those states are designed as carefully as the full ones and always point at the next action.
- Supercharge the defaults. Before adding a component, upgrade the plain one, so a list of checked-in students uses initials and a status dot in place of bullets, and a number column uses tabular figures and right alignment.

### UX, from Don't Make Me Think

- Self-evident first, self-explanatory at worst. Krug's line is "If you can't make a page self-evident, you at least need to make it self-explanatory," so every screen is judged by whether a ninth grader who has never seen Gatsby can use it without a single question forming, and any question mark in their head is a defect to fix in the layout rather than in the copy.
- People scan, satisfice and muddle through. Krug writes "We don't read pages. We scan them," and "We don't make optimal choices. We satisfice," which means the first plausible thing a student sees will be tapped, so the first plausible thing on the Shifts tab has to be the right one, which is the soonest open shift with its Sign up button, not a filter bar.
- Clicks are cheap when each one is a mindless, unambiguous choice. Signing up can take three taps if every tap is obvious, and it is a failure at one tap if that tap is a guess between two buttons that both look primary.
- Conventions beat cleverness. In his words, innovate when you know you have a better idea and take advantage of conventions when you don't, so the phone uses a bottom tab bar, a back gesture and a share-sheet-style drawer, and the desktop uses a sidebar, a table and `⌘K`, and any invented interaction has to win a side-by-side test first.
- Make it obvious what is clickable. Buttons look like buttons and words in plain ink are not links, which on the kiosk means the menu button is a real round button with a visible edge, and the "Check in by name" fallback lives in that menu behind the teacher PIN, run by the teacher, not offered to students on the screen.
- Omit needless words. Krug's rule is to get rid of half the words on each page and then half of what is left, so happy talk ("Welcome back to Gatsby!") and instructions ("Tap a shift below to sign up") are removed in favor of a layout that does not need them, which is the Copy section's rule with a source.
- Every screen passes the trunk test. Dropped on any screen with no context, a person can tell what app this is, which screen they are on, what the main choices are and how to get back, so every teacher view has its title in the header and every phone screen has a tab bar or a back arrow, and never both missing.
- The home page explains the whole thing in a glance. The signed-out front page states in one plain sentence what Gatsby does for a student and a teacher, and puts sign-in one click away in the header and under the headline, because that page is the only place a newcomer forms the model of the app.
- Usability is common courtesy, and goodwill is a reservoir. Each needless sign-in, lost draft, unexplained refusal or text at 10pm drains it, so Gatsby never asks for what it already knows (a staff phone from the roster, a student's email at sign-in), never loses typed input on an error, and respects quiet hours from 8am to 9pm Pacific.
- Test with a few real people, early and often. Before a flow merges, someone outside the build watches one real person (a student, an ASB officer, Mr. Pham) try it without help, and the first stumble is fixed before the second test.

### Philosophy, from The Design of Everyday Things

- Discoverability and understanding are the two jobs. A person must be able to find out what actions are possible and what the current state is, so the student always sees whether they are signed up, waitlisted or checked in on the shift itself, and Pham always sees whether the Canvas push is queued, sent or failed beside the hours it concerns.
- Signifiers are what a designer actually controls. The rotating code on the kiosk is useless without the line that says to scan it with your phone camera, and a draggable shift on the calendar shows a grip on hover, so each possible action carries a visible sign of itself.
- Mapping should be natural. Controls sit next to what they change and move the way the thing moves, so `A` sends a card left as absent and `D` sends it right as present, the way a swipe reads, and `W` and `S` move up and down the queue, the Undo toast appears where the action happened on a phone and bottom right on the desktop, and a time range slider runs left to right like a clock read on a timeline.
- Feedback is immediate and informative, and too much feedback is as bad as none. Every tap answers within 100ms with an optimistic state; a kiosk check-in answers with the student's name, a sound and a color fill visible from across the room; and nothing pings, toasts or texts for an event the person did not cause or need.
- Give a good conceptual model through the system image. Students should understand Gatsby as "sign up, show up, scan, hours appear," so the Hours tab shows each hour traced back to the shift and session that earned it, and the grade view shows the curve as the class average line rather than as a formula.
- Put knowledge in the world, not in the head. Pham should never need to remember a rule, a key or a student's ID, so shortcuts live in tooltips and the `?` sheet, the settings search finds a setting by what he wants to do, and the grade curve is shown on the chart instead of in a doc.
- Constraints prevent errors before they happen. The database already refuses double signups, overlaps and over-capacity (northstar rule 2), and the interface mirrors those constraints by disabling or hiding the impossible choice and saying why in place, rather than letting the request fail.
- Human error is bad design. A forgotten checkout is not the student's fault to be punished with a full shift of hours or with zero, so the interface asks for the missing time, flags it for review and makes the honest path the easy one; when Pham makes a slip, it is undone, and when he makes a mistake, the review queue catches it.
- Design for slips with undo, sensibility checks and forcing functions. Undo is the default, a sensibility check warns before granting 50 hours to one student or texting all 96 at once, and the kiosk exit is a deliberate forcing function (a menu item and the PIN, or a long press and the PIN) because a student closing it ends check-in for everyone.
- Beware mode errors. A screen that behaves differently in different modes shows the mode loudly, so the kiosk in check-out mode looks visibly different from check-in mode, and an admin acting with a scoped grant on someone else's behalf sees that scope in the header.
- Complexity is fine and confusion is the enemy, and featuritis is a deadly temptation. Pham's console may hold a hundred settings, scoped admin grants and Canvas mapping, and that is acceptable as long as each is findable and the defaults are right; a student screen, by northstar rule 1, never earns a fourth thing.
- Solve the correct problem. Before building, a builder states what the person is trying to get done in their words, which is how "a chart of hours" becomes "show me who is below the class average with three weeks left, and let me text them," a chart that leads directly to an action.

## Review gate

Before a screen merges it passes the Vercel web interface guidelines, an `avoid-ai-design` audit in detect mode and the Canon checks below. Inter and the violet accent are deliberate choices from the brief, so they are marked as ignored for that scanner.

A reviewer runs every item on screenshots at 390x844 and 1280x800 plus a short click-through, and any fail sends the PR back. The five that matter most, in order, are 4, 5, 9, 2 and 8.

1. Squint: blur each screenshot until the text goes, and the thing the person came to do is still the darkest, largest or only violet element.
2. Trunk test: with no context a reviewer can name the app, the screen, the first tap and the way back, and every phone screen has a tab bar or a back button with the parent's name.
3. Nothing explains itself twice: no tagline, helper line, secondary label or tooltip repeats what the value or layout already says, and every chart names the action it leads to or is removed.
4. Optimistic: every write on the screen shows its result within 100ms in a throttled trace, before the network returns.
5. Undo: every write that has an inverse RPC toasts with Undo (a write with no inverse shows a done toast only, per rule 4 in `docs/agents/code-taste.md`), and both Undo and `⌘Z` return the screen and the database to the prior state, checked by refreshing.
6. Failure: with the server forced to refuse, the change reverts, the toast names the reason and offers Retry, and typed input is still there.
7. Offline: in airplane mode the screen follows its write class, so Class A buttons say Offline, Class B shows "N waiting", and nothing claims "Saved".
8. Refused in place: wrong inputs (a duplicate signup, a past date, over capacity, 0 hours, an unknown student) are blocked or explained at the control before any request goes out.
9. Back restores state: open a row from a scrolled, filtered list and go back, and scroll is within 8px with filters, tab and search text intact; a refresh keeps them because they live in the URL.
10. Three doors: every action is reachable by pointer and from `⌘K`, and every frequent one shows its key in the tooltip and on the `?` sheet with no clash in the left-hand cluster.
11. Keyboard only: the main task completes without the mouse, focus is always visible, and Esc pops one layer at a time and returns focus to the opener.
12. Targets: at 390 every tappable element is at least 44x44px and nothing that matters is under 16px.
13. Grayscale: every colored status still reads in grayscale through a word or a shape.
14. Boxes: no border or card that spacing could replace, and no card inside a bordered panel.
15. States designed: empty (first run, filtered, done), a loading skeleton matching the real rows, an error with Retry and the thousand-row version all exist and look intentional.
16. Spinner discipline: no spinner flashes for a 100ms load, nothing animates other than transform or opacity, and reduced motion removes translation. The front page is the one exception to the motion timings: its vignettes run 12-second loops with one element moving at a time, per ADR 0051, and no public motion hides content at first paint or delays the largest paint, per ADR 0068.
17. No layout shift: CLS stays under 0.02 on route change and on optimistic flips.
18. Thumb zone: at 390 the primary action sits in the bottom third or the sticky footer, and at 1280 it sits in the same fixed header slot it has on every view.
19. Bulk is one batch: acting on several selected rows gives one toast with counts and one Undo that reverts them all.
20. Sensibility checks: texting more than 20 people, granting more than 10 hours each or removing more than 10 signups asks once inline, and nothing else asks "are you sure" except permanent delete.
21. Mode is loud: kiosk mode, a scoped grant or "View as" shows in the header on every screen it affects.
22. Copy: errors name the problem and the fix, texts follow the Copy rules above, and no product other than Gatsby is named anywhere, except the front page partner wall, Canvas and the Why Gatsby note (ADR 0038).
23. Student surface: a student screen still holds exactly Shifts, Hours and Leaderboard, and anything new lives inside one of them.

## Taste log

Corrections from Josh, one dated line each, written so a reviewer can check them on a screenshot and enforced by the Review gate from the day they are added.
- 2026-12-18: Phone chrome is one floating icon-only pill tab bar (src/ui/pill-bar.tsx) for every role, and a root screen opens with a 28px title on its own row with air under it, no rule beneath, the 20px gutter, and at most one quiet round plus for New shift where shifts are listed.
- 2026-12-18: On a phone, Review has no Absent or Present buttons and no key hints; the card is swiped (right present, left absent) with a wash and a check or cross that never sits on top of the name, and the resting card sits fully inside the screen.
- 2026-12-18: Review decisions are staged while swiping and written only when Confirm is pressed on one last-look sheet (a bottom sheet on a phone, a 440px panel on the desktop); confirmed marks are final, with no Undo toast, no `⌘Z`, and the screen fades and rises away while the done state settles in (check, "All caught up", the counts, Today) in under a second.
- 2026-12-18: Review has no toasts and no hint words: the Deck and Grid switch sits at the right of the title row, the card is tall with name and hours on its top row, one small Undo and the "n of N" sit at the bottom corners, and Grid is a wrapping two-across chip grid with the count and Confirm in a bar under it, never floating over the list (ADR 0065).
- 2026-12-18: Review offers List, Deck and Grid on the title row, remembered per device; List is the home page demo row (name, shift and times on a second line, hours, black Present and grey Absent on the right, a marked row shows its pill and Undo) and is the desktop default, while a phone opens on Deck and List there drops the two marks under the name as wide buttons, the one place a phone Review shows them.
- 2026-12-18: The front page logo wall is static and centered, wrapping into centered rows with the caption centered under it; no marquee, belt or edge fade.
- 2026-12-18: A phone picture of a text thread looks like a real messages app (frame, Dynamic Island, status bar, contact header, tailed bubbles, read receipt, input bar), not a sketch.
- 2026-12-18: The front page console demo shows the full real console nav, with unwired rows present but inert.
- 2026-12-18: Pricing publishes no list price: students $0, schools free in the limited beta, districts Contact us.
- 2026-12-18: Don't crowd the kiosk: the screen holds the title, the QR, a thin time bar and one quiet menu, with the name fallback, New code now, new window, full screen and exit inside the menu. Check in by name, New code now and Exit each ask for the teacher PIN once and then run, while a new window and full screen do not, because a student at an unattended kiosk must not be able to rotate codes or check people in.
- 2026-12-18: The front page wall shows four logos on phones, feature sections carry no numbered steps, and an inline logo in a heading sits on the text baseline and wraps with its word, never past the column.
- 2026-12-18: Public pages are still and whole on the first frame: no reveal or scroll-driven motion, no blurred sticky header, and nothing pops in after the script loads.
