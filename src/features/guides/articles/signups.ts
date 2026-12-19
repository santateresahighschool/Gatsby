import type { Guide } from "../types";

export const SIGNUPS: Guide[] = [
  {
    slug: "signup-com-alternative",
    title: "What is a good SignUp.com alternative for schools?",
    description: "When a school outgrows SignUp.com for volunteer shifts and service hours, here is what to look for in an alternative and where Gatsby fits.",
    answer:
      "A good SignUp.com alternative for a school is one that knows who your students are before they sign up, records when they actually arrived and left, and turns that attendance into service hours without a spreadsheet in between. The way to find it is to write down what your program really needs, test each tool against that list, and plan the switch so nobody loses hours they already earned.",
    sections: [
      {
        heading: "Write down what your program needs",
        body: [
          "Start with the jobs the tool has to do rather than the tools themselves, and for most school programs that list is short: students sign in without making a new account, shifts have a capacity and a waitlist, attendance is recorded when someone arrives and leaves, and the hours end up somewhere a teacher can approve and a grade or graduation check can read.",
          "A general sign-up tool treats every participant as a stranger who types a name, an email and often a phone number for each sign-up, while a school already has a roster. If you want the roster to do the typing, and you want to see every student's hours in one place, put that on the list now because it narrows the field quickly.",
        ],
      },
      {
        heading: "Check each tool against the list",
        body: [
          "SignUp.com is a broad sign-up tool used by schools, sports teams, churches and nonprofits, and it does the general job well. At the time of writing its public pricing page lists a free Basic plan, paid Starter, Plus and Max plans, and a Campus plan for K-12 schools that starts at $99 a year. Waitlist notifications start on Starter, participant check-in appears on Plus and above, and advanced participant hours tracking is listed on Max and Campus, so a school that wants sign-ups, check-in and hours in one place is usually looking at the upper tiers.",
          "Whatever tool you test, ask where hours come from. Hours credited from a real check-in to check-out session, or from a fixed value the teacher sets per shift and confirms, are easier to defend than hours that are simply copied from the schedule, and the [hours from attendance](/guides/hours-from-attendance-not-schedules) guide explains why that matters when a grade depends on the number.",
        ],
      },
      {
        heading: "Be clear about what a school tool will not do",
        body: [
          "Tools built for one job usually give up another. A school-focused tool may not collect money, run potluck lists or invite people through social media, and if your sign-ups are mostly parents bringing snacks, a general tool is the better fit. If they are students earning hours for a class, a club or graduation, a tool built around a roster and attendance will serve you better.",
        ],
      },
      {
        heading: "Switch without losing anyone's hours",
        body: [
          "Ask each candidate how it brings in your old history before you commit, because a mid-year switch should never cost a student the hours they have already earned. A good import shows you what it is about to bring in and can be undone if something looks wrong.",
        ],
      },
    ],
    fits: [
      "Gatsby is built for the school case described above. Students sign in with their school Google account, and Gatsby matches each one to the roster so the form disappears, which is also what lets a teacher see every student's hours, rank and missing check-outs in one place. Students take a shift in a couple of taps, scan a rotating QR code at the door, and the teacher approves hours from one queue.",
      "In Gatsby, hours are credited from a check-in to check-out session or from a fixed value the teacher sets per shift, and nothing counts until the teacher marks the student present. Gatsby does not collect money, run potluck lists or invite people through social media, and it is not built for groups with no roster, so a parent-snack sign-up is better served by a general tool.",
    ],
    faq: [
      {
        q: "Can I move my old sign-up history into Gatsby?",
        a: "Send us your SignUpGenius export and we will import it for you, with past signups and hours tagged on every row so a mistake can be undone. Other tools work the same way: write to us and we will look at your export with you.",
      },
      {
        q: "Is Gatsby free?",
        a: "Students use Gatsby free, forever, and student data is never sold, shown to another school or used for ads. Schools are free during the limited beta, and districts can write to hello@ourgatsby.com to talk about a district setup.",
      },
    ],
    related: ["signupgenius-alternative-for-schools", "modern-sign-up-software-for-schools", "track-volunteer-hours-high-school"],
  },
  {
    slug: "signupgenius-alternative-for-schools",
    title: "What is the best SignUpGenius alternative for schools?",
    description: "SignUpGenius is a fine general sign-up sheet. Here is what a school volunteer program should weigh when it needs check-in and service hours too.",
    answer:
      "The best SignUpGenius alternative for a school is the one that closes the gap between who signed up and who actually showed up, because that gap is where teachers lose their evenings retyping a clipboard. Decide what happens after the sign-up in your program, compare tools on that, and make sure your existing history can come along.",
    sections: [
      {
        heading: "Decide what happens after the sign-up",
        body: [
          "SignUpGenius says on its homepage that it is free to start and that the free plan includes every product, with paid plans adding higher email and text limits and the option to remove ads. It is quick to set up, families already know it, and for one-off sign-ups such as a bake sale or a conference schedule it is hard to beat.",
          "Volunteer programs that count hours need more than a filled slot. They need to know that the student came, how long they stayed, and whether a teacher agreed, and they need the total to land somewhere a grade or a graduation check can read it. If that lives outside the sign-up tool, someone exports a sheet and retypes it, usually at night, so write down who does that work today and how long it takes.",
        ],
      },
      {
        heading: "Test whether the sign-up becomes the record",
        body: [
          "Look for a tool where the sign-up is the start of the record rather than the whole of it. The useful chain is a claim on a shift, then a scan in and a scan out, then an hours entry that a teacher confirms, so the number a student sees is the number the teacher approved.",
          "Run one real shift through each tool you are considering and see whether the numbers need any retyping afterward. A tool that passes that test saves more time than any feature on its pricing page.",
        ],
      },
      {
        heading: "Bring your history with you",
        body: [
          "Switching mid-year should not cost anyone their hours, so check that the new tool can import an export from the old one, lets you review it before it applies, and can undo it if the match goes wrong. See [moving off paper and old sheets](/guides/move-off-paper-sign-up-sheets) for how a switch usually goes.",
        ],
      },
    ],
    fits: [
      "Gatsby keeps the easy sign-up that people like about SignUpGenius and adds what a school needs after it, which is roster sign-in, QR check-in and out, an hours ledger and a review queue for the teacher. A signup is a claim on a shift, a session is the scan in and the scan out, and an hours entry is a ledger row the teacher confirms.",
      "For the switch, send us your SignUpGenius export and we will import it for you: the whole file is staged for review, people are matched to the roster, practice sign-ups are skipped, student phone numbers are dropped, and the import can be undone while it is still provisional.",
    ],
    faq: [
      {
        q: "Do students need to make an account?",
        a: "No new account. Students sign in with their school Google account or a six-digit code sent to their school email, and Gatsby matches them to the roster.",
      },
      {
        q: "Does Gatsby show ads?",
        a: "No. Gatsby has no ads, no analytics trackers and no tracking cookies, and student data is never used for advertising.",
      },
    ],
    related: ["signup-com-alternative", "club-sign-up-sheet", "school-event-check-in"],
  },
  {
    slug: "modern-sign-up-software-for-schools",
    title: "What does modern sign-up software for schools look like?",
    description: "Modern school sign-up software knows the roster, works on a phone in two taps, and connects sign-ups to attendance and hours. Here is the checklist.",
    answer:
      "Modern sign-up software for a school asks students for nothing the school already knows, works in a couple of taps on a phone, enforces capacity and waitlists on its own, and carries each sign-up through to check-in and credited hours so the teacher never rebuilds the record by hand. Use that as a checklist when you evaluate a tool.",
    sections: [
      {
        heading: "Keep the student side almost empty",
        body: [
          "A student should see only what they need, which is the shifts they can sign up for, their own hours, and perhaps a leaderboard inside their school. Every extra screen is a question the teacher answers in the hallway, so cut anything else.",
          "Sign-up should be one tap on an open shift, a full shift should offer the waitlist, and cancelling before the start should be one more tap. Test this on a phone, with one thumb, before you believe it.",
        ],
      },
      {
        heading: "Make the teacher side fast",
        body: [
          "Teachers do the real work, so the console should be built for speed rather than only for simplicity. Look for a command palette that finds any setting, page or action by name, a review queue you can run from the keyboard, and an undo on every bulk action, because those are what make a Tuesday afternoon of approvals bearable.",
          "Scheduling should be quick too. A shift that can repeat every week and skip the school's no-school days saves hours over a semester, and a calendar that shows the whole week or month at once saves the rest.",
        ],
      },
      {
        heading: "Check that the rules live in the database",
        body: [
          "Capacity, waitlist order, double-booking and the hours ledger should be enforced by the database rather than by the screen, so two students tapping the last spot at the same moment cannot both get it and an hour cannot be quietly edited away. Ask a vendor directly how this works, since it is the part of modern software you never see and the reason the numbers can be trusted at grading time.",
        ],
      },
    ],
    fits: [
      "Gatsby was designed against this list, with the calm, keyboard-fast feel of tools like Linear on the teacher's laptop and a native-feeling app on the student's phone. A student on Gatsby sees three things, which are the shifts they can sign up for, their own hours, and a leaderboard inside their school.",
      "On the teacher side a command palette opens with Cmd-K, the review queue runs from the keyboard, every bulk action comes with an undo, and a shift can repeat every week while skipping the school's no-school days. Capacity, waitlist order, double-booking and the hours ledger are enforced in Gatsby's database rather than in the screen.",
    ],
    faq: [
      {
        q: "Does it work on phones and laptops?",
        a: "Yes. Student screens are designed at phone width first and can be added to the home screen like an app, and the teacher console is designed for a laptop keyboard while still working on a phone.",
      },
    ],
    related: ["sign-up-waitlist", "stop-double-booking-volunteers", "teacher-review-volunteer-hours-fast"],
  },
  {
    slug: "club-sign-up-sheet",
    title: "How do you make a club sign-up sheet that students actually use?",
    description: "A club sign-up sheet gets used when it takes two taps, shows what is still open, and tells students their hours. Here is how to set one up.",
    answer:
      "Students use a club sign-up sheet when it opens on their phone already signed in, shows only the shifts they can still take, and lets them see their hours afterward, so the sheet becomes something they check rather than something they are chased to fill out. Build it from shifts, let the roster do the typing, and close the loop with hours.",
    sections: [
      {
        heading: "Break the work into shifts",
        body: [
          "Split the work into shifts with a time and a capacity, such as four people from 3:00 to 4:30 in room 204, rather than one open list of names. Each shift fills on its own, a full shift can send new sign-ups to a waitlist, and students can see how many spots are filled before they tap.",
        ],
      },
      {
        heading: "Let the roster do the typing",
        body: [
          "Every field you ask a student to fill is a reason for them not to finish, so use a tool that signs students in with their school account and already knows their name and grade. If some roles are meant for certain grades, limit the shift to those grades so a senior-only role does not fill with freshmen.",
        ],
      },
      {
        heading: "Share one link",
        body: [
          "Create the shifts once, share a single link in the places students already look, such as the club chat or the announcements, and let students find their own slots from there. One link that works on a phone beats a poster and a form.",
        ],
      },
      {
        heading: "Close the loop with hours",
        body: [
          "A sheet that ends at the sign-up gives students no reason to come back. Pair it with check-in at the [QR code at the door](/guides/qr-code-check-in-for-volunteers) and show hours as waiting until the advisor confirms them, then count them toward a goal the student can see. That small feedback loop is what keeps a club's sign-ups alive past the first month.",
        ],
      },
    ],
    fits: [
      "In Gatsby a club advisor creates the shifts once, shares the link, and students sign up with their school account in two taps, with the filled-of-capacity count visible before they tap and a full shift sending new sign-ups to its waitlist. Gatsby already knows students' names and grades from the roster, so there are no fields to fill, and a shift can be limited to certain grades.",
      "After the sign-up, the student checks in with the QR code at the door, the hours show up as waiting until the advisor confirms them, and then they count toward the goal on the student's Hours tab.",
    ],
    faq: [
      {
        q: "Can several clubs at one school use Gatsby?",
        a: "Yes. An admin can give another staff member access to just their own group or event, so an advisor runs their club without seeing or changing anyone else's.",
      },
    ],
    related: ["volunteer-sign-up-for-school-events", "nhs-key-club-service-hours", "recurring-volunteer-shifts"],
  },
  {
    slug: "volunteer-sign-up-for-school-events",
    title: "How do you set up a volunteer sign-up for a school event?",
    description: "A step-by-step way to set up volunteer roles for a school event, from shifts and capacity to check-in and hours.",
    answer:
      "To set up a volunteer sign-up for a school event, split the event into roles with their own times and headcounts, publish them where students already sign in, check people in at the door, and confirm hours afterward from the check-in record. A game night, for example, might have four people on setup from 5:00 and two on the ticket table from 6:30.",
    sections: [
      {
        heading: "Plan roles with real times",
        body: [
          "Volunteers rarely work the whole event, so give each role its own start and end and its own headcount. Setup, the ticket table and cleanup are separate jobs with separate hours, and splitting them lets each one fill on its own.",
        ],
      },
      {
        heading: "Decide how hours are credited",
        body: [
          "Pick a credit rule before anyone signs up. Fixed credit gives every present volunteer the same hours for the shift, which suits a role that is either done or not, while actual credit counts the minutes between check-in and check-out, clamped to the shift, which suits open-ended help where people come and go.",
        ],
      },
      {
        heading: "Publish the roles where students sign in",
        body: [
          "Share one link to the event in the channels students already read, and make sure the roles are visible to the right audience, so a staff role does not confuse a student looking for a volunteer slot.",
        ],
      },
      {
        heading: "Run the door, then review",
        body: [
          "On the night, put a laptop or tablet at the door in [kiosk mode](/guides/school-event-check-in) and let volunteers scan in and out. The next morning go through the sessions, mark people present or absent, and let the confirmed hours land in each student's total.",
        ],
      },
    ],
    fits: [
      "In Gatsby an event such as a game night holds several shifts, and each fills and credits on its own. Event templates keep the roles' times relative to the event's start, so moving the start moves every role with it, and a past event can be duplicated to a new date without copying its sign-ups.",
      "Each Gatsby event picks fixed credit or actual credit, and every session waits in the review queue after the event, where you mark people present or absent. Each shift also has an audience of students, staff or both, so a paid staff role and a student volunteer role can sit under the same event while students only see the shifts meant for them.",
    ],
    faq: [
      {
        q: "Can staff sign up for the same event?",
        a: "Yes. Each shift has an audience of students, staff or both, so a paid staff role and a student volunteer role can sit under the same event while students only ever see the shifts meant for them.",
      },
    ],
    related: ["school-event-check-in", "sign-up-waitlist", "verify-student-volunteer-hours"],
  },
  {
    slug: "sign-up-waitlist",
    title: "How should a waitlist work on a school sign-up?",
    description: "A good school sign-up waitlist promotes the next student automatically, stops before the shift starts, and never lets a waitlisted student earn hours.",
    answer:
      "A waitlist on a school sign-up should promote the first student in line the moment a spot opens, stop promoting close enough to the start that nobody is surprised by a last-minute shift, and keep waitlisted students from earning hours until they are actually in. Those three rules cover almost every complaint teachers have about waitlists.",
    sections: [
      {
        heading: "Order the line first come, first served",
        body: [
          "When a shift is full, a new sign-up should join the waitlist in the order it arrived. When a confirmed student cancels or the teacher raises the capacity, the first student in line should become confirmed automatically, and the system should keep a record of when that happened so there is never an argument about who was next.",
        ],
      },
      {
        heading: "Stop promoting before the shift",
        body: [
          "A spot that opens ten minutes before a shift is not much use to a student across campus, so choose a cutoff a set time before the start, such as two hours, after which the waitlist no longer promotes. Make that cutoff a setting rather than a rule baked in, since a lunchtime shift and an evening event need different answers.",
        ],
      },
      {
        heading: "Keep waitlisted students out of the hours",
        body: [
          "A student still on the waitlist should not be able to check in or be credited for that shift, which keeps hours honest. If the teacher wants them anyway, the teacher should be able to give them a spot directly instead of working around the system.",
        ],
      },
      {
        heading: "Decide whether you want a waitlist at all",
        body: [
          "Some programs prefer a full shift to simply close, because a waitlist implies a promise they do not want to manage. Pick the option that matches how your program runs and make sure the tool lets you switch it off.",
        ],
      },
    ],
    fits: [
      "Gatsby's waitlist follows these rules in the database, so the order is exact even when two people cancel at once. A new sign-up on a full shift joins the waitlist in order, and when a spot opens the first student in line becomes confirmed automatically and Gatsby records when that happened.",
      "Promotion stops a set time before the start, two hours by default, and a school can change that in settings. A waitlisted student cannot be checked in or credited for the shift, the teacher can give them a spot directly, and a school that prefers full shifts to close can switch the waitlist off.",
    ],
    faq: [
      {
        q: "Can a school turn the waitlist off?",
        a: "Yes. The waitlist is a setting, so a school that prefers full shifts to simply close can switch it off.",
      },
    ],
    related: ["stop-double-booking-volunteers", "volunteer-shift-reminders", "modern-sign-up-software-for-schools"],
  },
  {
    slug: "recurring-volunteer-shifts",
    title: "How do you schedule recurring volunteer shifts for a whole semester?",
    description: "Schedule weekly volunteer shifts once, skip school holidays automatically, and see every date before publishing.",
    answer:
      "To schedule recurring volunteer shifts for a semester, define the shift once with its weekdays, time and capacity, repeat it until the end of the term, and let the software skip the days school is closed, then check the generated dates before anyone signs up. Doing it as one rule instead of dozens of copies is what keeps a semester-long program manageable.",
    sections: [
      {
        heading: "Define the shift once",
        body: [
          "Write the repeat as a single rule, such as every Tuesday and Thursday from 3:00 to 4:30, six students each, until the end of the term. The rule produces one shift per date, so students sign up for the specific days they can make, which is what a recurring program like tutoring or library help actually needs.",
        ],
      },
      {
        heading: "Skip the days school is closed",
        body: [
          "Enter the school's no-school dates once and let every repeating shift skip them, so nobody signs up for a Tuesday during spring break. Time should be handled in the school's own time zone, so a shift at 3:00 stays at 3:00 across daylight saving changes.",
        ],
      },
      {
        heading: "Preview every date before you publish",
        body: [
          "Look at the full list of generated dates before anyone can see them, with skipped dates and minimum days marked, so you know exactly what will be created. A preview takes thirty seconds and saves a week of corrections.",
        ],
      },
      {
        heading: "Allow exceptions for single dates",
        body: [
          "Sometimes a teacher needs a one-off shift on a no-school day, or needs to log a Saturday event after the fact. Make sure the tool takes a single date exactly as typed, even when it falls on a holiday or in the past.",
        ],
      },
    ],
    fits: [
      "Gatsby does the repeat in one step and builds each shift in the school's own time zone. The school's no-school dates live in Gatsby's settings, a repeating shift skips them, and before you confirm, the preview marks every skipped date and every minimum day.",
      "A one-off date in Gatsby is taken exactly as typed, even on a no-school day or in the past.",
    ],
    faq: [
      {
        q: "What about drop-in programs where students do not sign up first?",
        a: "Mark the event as drop-in and any rostered student can check in without signing up, and the check-in creates the sign-up for them. See [drop-in tutoring attendance](/guides/drop-in-tutoring-attendance).",
      },
    ],
    related: ["drop-in-tutoring-attendance", "volunteer-sign-up-for-school-events", "club-sign-up-sheet"],
  },
  {
    slug: "sign-up-without-collecting-student-info",
    title: "Can students sign up without typing their name, email and phone every time?",
    description: "Students can sign up in two taps when the sign-up tool matches their school account to the roster instead of asking for contact details.",
    answer:
      "Yes, when the sign-up tool signs students in with their school account and matches them to the school's roster, there is nothing left to type, and the school collects less personal data as a bonus. The setup takes three moves, which are to understand why forms existed, connect the roster, and keep sensitive details out of the system.",
    sections: [
      {
        heading: "Understand why the forms existed",
        body: [
          "General sign-up tools ask for a name, an email and a phone number because they do not know who you are. That is reasonable for a parent signing up to bring cupcakes and wasteful for a student whose school already knows their name and grade.",
        ],
      },
      {
        heading: "Connect the roster and the school domains",
        body: [
          "Give the tool your roster and the email domains your school uses, so that when a student signs in the account links to their roster row and someone whose address is neither on the roster nor on the school's domains is turned away. Prefer a six-digit sign-in code over a magic link, because school mail scanners often open links before the student does and spend them.",
        ],
      },
      {
        heading: "Collect less personal data",
        body: [
          "Do not import student phone numbers if you can avoid it. A student who wants text reminders can add and confirm their own number, and teachers can see whether a student opted in without ever seeing the number. See [student privacy in sign-up tools](/guides/student-privacy-in-sign-up-tools).",
        ],
      },
    ],
    fits: [
      "Gatsby works this way. A student signs in once with Google or a six-digit code sent to their school email, and every sign-up after that is a tap. The school lists its email domains and roster in Gatsby, and when a student signs in Gatsby links the account to their roster row.",
      "Gatsby never imports student phone numbers. A student who wants text reminders adds and confirms their own number, and teachers see only whether a student opted in, never the number itself.",
    ],
    faq: [
      {
        q: "Do students need a Google account?",
        a: "No. Google sign-in is one option, and the other is a six-digit code emailed to the student's school address.",
      },
    ],
    related: ["student-privacy-in-sign-up-tools", "modern-sign-up-software-for-schools", "club-sign-up-sheet"],
  },
  {
    slug: "stop-double-booking-volunteers",
    title: "How do you stop students from signing up for two shifts at the same time?",
    description: "Overlapping sign-ups inflate hours. Here is how to prevent double-booking so a student cannot earn credit for two places at once.",
    answer:
      "You stop double-booking by having the sign-up system refuse a second shift that overlaps one the student already holds, at the moment they try, rather than catching it later in a report. Prevention at the point of sign-up keeps hours honest without anyone auditing them.",
    sections: [
      {
        heading: "Understand what overlap does to hours",
        body: [
          "When each sign-up counts its own scheduled time, a student signed up for a long shift and a short one inside it can show more hours than there were on the clock. Seeing that cost clearly is what justifies setting the rule up front.",
        ],
      },
      {
        heading: "Refuse the overlap when the student signs up",
        body: [
          "Choose a tool that checks for overlap at the moment of sign-up and says no, rather than one that lets both through and flags them in a weekly report. The check belongs in the database, which also protects capacity, so when two students tap the last open spot at the same moment one gets it and the other gets the waitlist, and a teacher cannot shrink a shift below the number already confirmed.",
        ],
      },
      {
        heading: "Handle shifts that move after sign-up",
        body: [
          "If a teacher moves a shift and it now clashes with another sign-up a student holds, the pair should be flagged for the teacher to resolve with a reason rather than silently left in place.",
        ],
      },
      {
        heading: "Allow an override with a reason",
        body: [
          "Occasionally an overlap is legitimate, such as a student genuinely covering two nearby tables. Let a teacher approve it on purpose and record why, so the exception is visible later.",
        ],
      },
    ],
    fits: [
      "Gatsby refuses an overlapping sign-up in its database, so it is impossible for a student to be confirmed in two places at once unless a teacher overrides it and records why. If a teacher moves a shift and it now clashes with another sign-up a student holds, Gatsby flags the pair for the teacher to resolve with a reason rather than silently leaving the student in both.",
      "The same database rules protect capacity in Gatsby. When two students tap the last open spot at the same moment, one gets it and the other gets the waitlist, and a teacher cannot shrink a shift below the number already confirmed.",
    ],
    faq: [
      {
        q: "Can a teacher allow an overlap on purpose?",
        a: "Yes, with a recorded reason, which is useful for a student who is genuinely covering two nearby tables.",
      },
    ],
    related: ["sign-up-waitlist", "hours-from-attendance-not-schedules", "correct-volunteer-hours"],
  },
  {
    slug: "move-off-paper-sign-up-sheets",
    title: "How do you move a school volunteer program off paper sign-up sheets?",
    description: "A practical path from clipboards and old sign-up sheets to one app, without losing anyone's hours in the switch.",
    answer:
      "To move a volunteer program off paper, bring the existing roster and past hours in first, run the next shifts with sign-up and QR check-in in the new app, and keep a way to credit the occasional paper sheet so nobody is lost while habits change. Do it in that order and the switch feels like an upgrade rather than a restart.",
    sections: [
      {
        heading: "Bring the history across first",
        body: [
          "Students care most that the hours they already earned are still there, so import past sign-ups and hours before the first new shift. Pick a tool that stages the import for review so the teacher sees the counts and the per-person totals before anything is applied, and that can undo it if something looks wrong.",
        ],
      },
      {
        heading: "Replace the clipboard at the door",
        body: [
          "The clipboard disappears when checking in on a phone is faster than writing on paper. A laptop or tablet at the door can show a rotating QR code that students scan in and out with their phone camera, and a student without a phone can type their name at the kiosk.",
        ],
      },
      {
        heading: "Keep a door open for paper",
        body: [
          "Some shifts happen off campus or when the kiosk is down, and a program that refuses all paper will lose those hours. Keep a way to read a photographed sheet, check the names and times that were read, and credit them as one batch that can be undone. See [Paper In](/guides/paper-sign-in-sheet-to-hours) for how that works in practice.",
        ],
      },
      {
        heading: "Retire the sheets once habits change",
        body: [
          "After a few weeks of the new flow, announce a date after which paper is only the backup. Students follow the path of least effort, and once the app is also the path of least effort the clipboard fades on its own.",
        ],
      },
    ],
    fits: [
      "Gatsby is built around that switch, with a hand-run import of past sign-up history and Paper In for the sheets that still turn up. Send us a SignUpGenius export and we import it staged for review, so the teacher sees the counts and the per-person totals before anything is applied, and the import can be undone while it is still provisional.",
      "At the door, a laptop or tablet shows a rotating QR code, students scan in and out with their phone camera, and a student without a phone types their name at the kiosk. With Paper In, an admin photographs the paper sheet, checks the names and times Gatsby read from it, and credits them as one batch that can be undone.",
    ],
    faq: [
      {
        q: "How long does a switch take?",
        a: "It depends on the size of your roster and history. Write to hello@ourgatsby.com and we will plan it with you.",
      },
    ],
    related: ["paper-sign-in-sheet-to-hours", "signupgenius-alternative-for-schools", "school-event-check-in"],
  },
];
