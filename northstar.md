# Gatsby northstar

## Why

School volunteering runs on two broken halves. Sign-up sheets (signup.com, SignUpGenius) know who said they would come but not who actually came, and hour trackers (x2VOL, Helper Helper, Track It Forward) know the hours but are form-heavy legacy software that students tolerate and nobody loves. In between sits a clipboard where students write their name, a time in and a time out, and a teacher who retypes it into a spreadsheet at night.

## Goal

One app where a student signs up, walks in, scans in and out on their own phone, and watches their hours and rank move, while the teacher builds events with real logic in seconds and never retypes anything. It should feel like the Linear team built a sign-up app: calm, fast, full of whitespace, keyboard-first on a laptop and properly native on a phone.

The pilot is the Santa Teresa High School ASB after-school help and event program. If it replaces the paper sheet there, it goes to the other clubs at that school (NHS, CSF, Key Club, counselors), then the district, then any school that tracks service hours.

## Positioning

Gatsby is a product for any school or organization that runs sign-ups, and Santa Teresa High School is its first customer. The enemy is the clunky sign-up apps people tolerate today, and Gatsby wins by being better designed. Public pages never name a customer or a competitor, and a customer's own app lives on its own subdomain, such as sths.ourgatsby.com later.

## Who

- Student: signs in with Google and does exactly three things, which are sign up, check hours and see the leaderboard. Nothing else earns a place on their screen.
- Teacher: creates and runs events, takes attendance, approves hours and exports for grading. Every core teacher flow is overbuilt and every edge case is handled.

## Hard rules

1. Students get three things. Any new student feature has to displace one of them or live inside one of them.
2. The database guarantees correctness. Capacity, waitlist order, overlap, attendance and the hours ledger are enforced in Postgres, not in the UI.
3. Hours are a ledger. Rows are voided with a reason, never deleted or edited silently.
4. AI proposes and the teacher confirms. Nothing AI-generated is published, credited or sent without a human tap.
5. Mobile is designed, not shrunk. Every student flow is designed at phone width first, and the teacher's laptop is designed for keyboard speed.
6. School-specific things (email domains, bell schedule, hours goal, branding) are configuration, never code.
7. Students are free forever, and student data is never sold, shown to other schools or used for ads.

## Win condition for the pilot

The ASB sign-in clipboard disappears, and the teacher stops exporting from one tool and retyping into another.
