# Gatsby northstar

## Mission

Beat SignUpGenius and every old sign-up app on design, user experience and speed, both page speed and how fast we ship, entering as ASB management software for high school student bodies. The gap should be obvious in the first minute: a sign-up in one tap, no account friction for students, instant pages and an advisor set up in minutes. Public pages never name these apps; they make the difference felt instead (ADR 0040).

## Why

School volunteering runs on two broken halves. Sign-up sheets (signup.com, SignUpGenius) know who said they would come but not who actually came, and hour trackers (x2VOL, Helper Helper, Track It Forward) know the hours but are form-heavy legacy software that students tolerate and nobody loves. In between sits a clipboard where students write their name, a time in and a time out, and a teacher who retypes it into a spreadsheet at night.

## Goal

A completely done ASB management platform for any school: the one place an ASB advisor and the student leadership team (ASB, student council, a leadership class) run their year, from events, shifts, check-in and hours to meetings and minutes, officer roles, elections and club charters (ADR 0040), with club money and purchase requests left to Daisy (ADR 0045). It should feel like the Linear team built it: calm, fast, full of whitespace, keyboard-first on a laptop and properly native on a phone.

The pilot is the Santa Teresa High School ASB. If it runs that student body's year, it goes to the other clubs at that school, then the district, then any school with a student body.

## Positioning

Gatsby sells an outcome, ASB management done, to the advisor who runs a student body, and Santa Teresa High School is its first customer. It is not pitched as a sign-up or to-do app; sign-ups and hours are its first modules. The front page says that in very few words. Public pages never name a customer or a competitor, and a customer's own app lives on its own subdomain, such as sths.ourgatsby.com later.

## Who

- Student: signs in with Google and does exactly three things, which are sign up, check hours and see the leaderboard. Nothing else earns a place on their screen.
- Officer: a student on the leadership team who holds grants, and reaches only the console tools those grants open; the console is not the student surface, so rule 1 still holds.
- Advisor: the staff admin who runs the student body, certifies its votes and approves its club paperwork.
- Teacher: creates and runs events, takes attendance, approves hours and exports for grading. Every core teacher flow is overbuilt and every edge case is handled.

## Hard rules

1. Students get three things. Any new student feature has to displace one of them or live inside one of them.
2. The database guarantees correctness. Capacity, waitlist order, overlap, attendance and the hours ledger are enforced in Postgres, not in the UI.
3. Hours are a ledger. Rows are voided with a reason, never deleted or edited silently, except when a person or school is offboarded (ADR 0049).
4. AI proposes and the teacher confirms. Nothing AI-generated is published, credited or sent without a human tap.
5. Mobile is designed, not shrunk. Every student flow is designed at phone width first, and the teacher's laptop is designed for keyboard speed.
6. School-specific things (email domains, bell schedule, hours goal, branding) are configuration, never code.
7. Students are free forever, and student data is never sold, shown to other schools or used for ads. For students it is name, email, grade, plus an opt-in phone number for reminders (ADR 0049).

## Production-ready

Gatsby is ready for schools we have never met when every gate in ADR 0048 passes, and its scoreboard line is the number to move.

## Win condition for the pilot

The ASB sign-in clipboard disappears, and the teacher stops exporting from one tool and retyping into another.
