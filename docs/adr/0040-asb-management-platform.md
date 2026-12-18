# 0040 Gatsby is ASB management for any school

Status: accepted, 2026-12-18; ranked item 1 (purchase requests and the student-body ledger) and the `money` capability are superseded by 0045, and the rest stands. Amends the goal and positioning of northstar.md, 0006 for officers and 0021's door-only limit on what students may hold.

## Decision

Gatsby exists to beat SignUpGenius and every old sign-up app (SignUp.com, MobileServe, Track It Forward) on design, user experience and speed, meaning both how fast its pages load and how fast we ship, and it enters that market leading as ASB management software for high school student bodies. That mission is the judge of every ranking below: a piece wins when it makes the gap to those apps obvious in the first minute, which means a sign-up in one tap, no account friction for students, pages that open instantly and an advisor set up in minutes. Those four are a floor every module must meet, not items on the list.

Gatsby is sold as the whole of running a student body, done, for any school: the software an ASB advisor and the student leadership team (ASB, student council, a leadership class) use to run their year. It is no longer pitched as a sign-up or service-hours app; shifts, sign-ups, check-in, hours, review, the leaderboard, Canvas and texts become the first modules of that product rather than the product itself. The front page says the outcome in a handful of words and lets the pictures carry the rest.

An officer is a student who holds a grant. Students without grants keep the three things of 0006, and an officer reaches the console only through the grants an advisor gives them; the console is not the student surface, so rule 1 still governs what every student sees on the phone while the leadership class gets real tools. ADR 0021 let students hold only the door capability, and this lifts that limit for the new officer capabilities alone, starting with `money` (file purchase requests) and later `minutes`; review, people and grades stay staff-only.

The missing pieces, ranked by value to an advisor per dollar of build and by how few minutes a day they cost the advisor to run, are these, and they are built in this order:

1. Purchase requests and the student-body ledger. An officer asks to spend money from an account, the advisor approves or denies with a reason, and every request is a row that is decided, never edited or deleted, which is the same ledger shape as hours. California's student-body fund rules (Ed Code 48930 to 48938) want a student organization approval, the advisor and a designated district or school administrator on every expense, and advisors usually run this on paper forms and a separate spreadsheet, so it is the page an advisor feels most, the one an auditor asks for, and a category the old sign-up apps cannot follow us into. The tracer bullet is the request and the advisor's decision; account balances, the council vote and the administrator's sign-off follow.
2. Meetings and minutes. A meeting is an event, so the kiosk already takes attendance and therefore quorum; a motion recorded with one tap (moved, seconded, vote count) writes the minutes, and a purchase approval becomes a motion in them.
3. Officer roles and duties. A role (president, treasurer, commissioner of spirit) is a named bundle of grants plus the shifts that role owns, and it rolls over to next year's officers in one step.
4. Elections. A ballot over the roster with Google sign-in means one student, one vote, with results the advisor certifies before anyone sees them. An open ballot appears as a card inside Sign up, so voting lives inside one of the three student things rather than becoming a fourth.
5. Club charters and renewals. A yearly form each club files with its advisor's name and officers, worked through the same triage queue as hours requests.

Announcements, the calendar and approvals already exist as texts, the schedule and triage, and grow inside those modules rather than as new ones.

## Cheap ideas we take

- Spirit points are the leaderboard grouped by class year: check-ins at rallies and games already credit people, so the class competition costs a grouping and no new machinery.
- Receipts go through Paper In: photograph a receipt, a model reads the vendor and amount, and the treasurer confirms it against the request it closes.
- Quorum comes free from kiosk attendance at a meeting, so minutes never need a roll call.
- Year rollover archives officers and grants and promotes the roster's grades in one undoable batch, which is the job every advisor dreads each June.

## Why

The owner decided the market is the student body, not the sign-up sheet: an advisor buys an outcome, a year that runs itself, and the money trail is what keeps them up at night and what the district audits. Every piece above reuses something Gatsby already has (the ledger, grants, the kiosk, triage, Paper In), so each one is a slice through existing machinery rather than a new product.
