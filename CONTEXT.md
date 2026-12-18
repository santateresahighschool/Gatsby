# Context: the words Gatsby uses

- School: the tenant. Holds the email domains, bell schedule, school calendar, hours goal and branding.
- Teacher: a staff account that can create events and approve hours. "Staff" in the old codebase.
- Student: a roster member who signs in with a school Google account.
- Roster: the list of students a school recognizes, with grade. Signing in with an unknown email is refused politely.
- Event: what a teacher plans, such as "Homecoming setup" or "After-school help". An event has one or more shifts.
- Series: the repeat rule that generates shifts for an event (every Tue and Thu, all semester).
- Shift: one dated block of time with a capacity. Students sign up for shifts, never for events.
- Signup: a student's claim on a shift. Its slot is confirmed or waitlist; its state is active, cancelled by the student, or removed by a teacher.
- Waitlist: an ordered queue on a full shift. The first in line is promoted automatically when a spot opens.
- Check-in and check-out: the student's own record of arriving and leaving, made by scanning the rotating code, at the kiosk, or by the teacher.
- Session: one check-in to check-out span. A shift can have one session per student.
- Kiosk: a teacher's laptop or projector in check-in mode, showing the rotating code and a type-your-name fallback.
- Credit rule: how a session turns into hours. Either fixed (the shift is worth 2 hours) or actual (minutes present, clamped to the shift).
- Hours entry: one row in the ledger. Voided, never deleted.
- Hours request: a student's claim for hours outside Gatsby, which a teacher approves or rejects.
- Leaderboard: ranks by credited hours, per grade, within one school.
- Triage: the teacher's queue of things to decide (requests, missing check-outs, flags), worked one card at a time with the keyboard.
