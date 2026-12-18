# signup.com (VolunteerSpot), what Gatsby copies, beats and drops

Source: two read-only organizer walkthroughs of the live ASB Hours 26-27 and STHS Activities 26-27 sign-ups on December 18, 2026 (dashboard recon and an hours deep dive, 6 screenshots). Nothing was saved, sent or checked in, so behavior after a Save, Delete or Send is unverified, and the participant side was only previewed. Numbers are snapshots (ASB showed 752 of 1,083 spots filled). This is the tool the ASB pilot replaces, so every pain point below is one our first teacher has already lived.

## How it works today

An organizer owns a SignUp (one per program and year, such as "ASB Hours 26-27") with eight tabs: Details, Spots, Participants, Messages, Reports, Invite, Collect Money, Settings, plus Preview. A Spot is a job with a count of people needed, a name, a time mode (from-to, at, or anytime) and either individual calendar days or a repeating schedule. Spots are listed by date, expanded by arrow, with a three-dot menu (Edit, Assign, Comment, Delete) per spot and a separate settings icon per date (Add, View, Copy, Delete, Lock). Students open a link, hide past and full spots, pick one, and must give full name, email and, for ASB, phone. Hours come from one report, Roster & Hours Tracking, which prints four columns (month, last month, year to date, all time) as decimals, and attendance comes from a printable sheet with a blank Initial column or a separate digital Participant Check-in tool reached from My Tools.

## Student side

Pain points, as far as the evidence reaches:
- Every sign-up asks for full name, email and phone each time, although the school already knows who the student is.
- The only proof a student did the hours is the organizer's policy text in the welcome message; the student cannot see their own hours or rank anywhere.
- No-shows are handled by a promise ("you will be removed and the slot will not count") that the software does not enforce, so students cannot tell whether a shift counted.
- A flat, filterable list of dates with filled counts is the whole browse experience, with no notion of what is theirs next.

Copy: hide full spots by default, show a student's own spots in one tap (their "Show My Spots"), swapping, and plain filled-of-capacity counts. Beat: Google sign-in against the roster so there are zero fields, one "My shifts" list that is next-up-first, and live hours and rank in the same three-tab app (ADR 0006). Drop: social sharing, money, comments on spots, the Idea Center.

## Teacher and organizer side

1. **Hours are not attendance.** The report calculates hours from the assignment's scheduled times and never shows whether the person came. A future assignment was excluded from totals but a no-show is indistinguishable from a worker.
2. **Overlaps double count.** One student's totals added a 15-hour assignment and a 7-hour one wholly inside it (22 scheduled hours for 15 clock hours), because each assignment is summed independently.
3. **No custom range, no correction.** The roster report offers only this month, last month, year to date and all time, there is no semester total, and a manual per-person adjustment, bonus or "double hours" multiplier was not found (a spot literally titled "DOUBLE hours" exists, the multiplier is by convention in the title).
4. **Check-in is a separate product with a printed sheet in GMT.** The check-in sheet records time in GMT for a California school, has a blank Initial column and nothing connects what is written on paper to the online roster. The digital check-in wizard is a three-step tool that did not even retain a checkbox during inspection.
5. **Removal is silent and unpriced.** Removing an assignment asks only Cancel or Delete, does not say if the student is notified, nor how a past report changes. Assign dialogs may be live-save with no Save button, so a slip is a real edit. One participant dialog briefly showed a different student's record while loading, which in a tool full of contact data is a privacy failure waiting to happen.
6. **Building a week takes three sections and a calendar.** Creating a spot means number, verb (do or attend versus bring), name, time mode, then a month-grid or repeat rule, then rich text, with "Add Another" and "Add Shifts" as two similar buttons. A repeat rule that generates no events only warns; editing one occurrence of a recurring spot has unknown series scope.
7. **Report plumbing.** Five report types, each its own screen with Day/Month/All Time/Range pickers, open in a popup that browsers block, and one CSV export led to a blocked page. Student email and phone print on any sheet unless a box is ticked, and the headers stay.

Copy: the repeat-rule idea (interval, start, end, weekdays), the day-grouped spot list with filled counts, the Interactive Reporting table (search, sortable, show/hide columns, CSV) which is nearly Linear's display-options pattern, Assign-a-person-to-a-spot, and the thank-you message. Beat, in order of how much it costs the teacher tonight: attendance is the source of hours (ADR 0005 scan-in/out, session, credit rule fixed or actual), overlaps are impossible by constraint (ADR 0004, the database refuses a second signup that overlaps), and hours are an append-only ledger with void-with-reason instead of silent delete and a custom date range on one screen. Also beat: a kiosk that writes in the school's time zone, one create dialog with a week of shifts and a "create another" toggle, and triage instead of eyeballing a roster for no-shows. Drop: collect money, five report types, social media invites, the Idea Center, categories, assistant-organizer permissions for the pilot, custom questions (the roster is the form), and phone as a required field.

## Unknowns to settle before we claim parity

Whether signup.com credits no-shows, the same-day cutoff and time-zone rule for "future" assignments, bonus multipliers, break deductions, whether digital check-in timestamps change hours, and what notification a removal sends. None of these were observed, so treat "they double count" as one observed case, not a law. Ask the ASB teacher before the demo.

## Three pain points Gatsby beats in the pilot

1. Hours that are really schedules: Gatsby credits from scan-in and scan-out sessions only.
2. Overlap and capacity enforced by hand: Gatsby enforces both in Postgres.
3. A clipboard plus a printed sheet plus a retype: Gatsby's kiosk, student scan and teacher triage write one ledger, exported to the grade book with no retyping.
