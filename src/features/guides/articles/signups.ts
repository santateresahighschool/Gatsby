import type { Guide } from "../types";

export const SIGNUPS: Guide[] = [
  {
    slug: "signup-com-alternative",
    title: "What is a good SignUp.com alternative for schools?",
    description: "When a school outgrows SignUp.com for volunteer shifts and service hours, here is what to look for in an alternative and where Gatsby fits.",
    answer:
      "A good SignUp.com alternative for a school is one that knows who your students are before they sign up, records when they actually arrived and left, and turns that attendance into service hours without a spreadsheet in between. Gatsby is built for exactly that loop: students sign in with their school Google account, take a shift in a couple of taps, scan a rotating QR code at the door, and the teacher approves hours from one queue.",
    sections: [
      {
        heading: "Where SignUp.com is strong",
        body: [
          "SignUp.com is a broad sign-up tool used by schools, sports teams, churches and nonprofits, and it does the general job well. Its public pricing page lists a free Basic plan, paid Starter, Plus and Max plans, and a Campus plan for K-12 schools that starts at $99 a year. Waitlist notifications start on Starter, participant check-in appears on Plus and above, and advanced participant hours tracking is listed on Max and Campus, so a school that wants sign-ups, check-in and hours in one place is usually looking at the upper tiers.",
        ],
      },
      {
        heading: "What a school program needs that a general tool does not assume",
        body: [
          "A general sign-up tool treats every participant as a stranger who types a name, an email and often a phone number for each sign-up. A school already has a roster, so Gatsby matches each student to it when they sign in with their school account, and the form disappears. The same roster is what lets a teacher see every student's hours, rank and missing check-outs in one place.",
          "The bigger difference is where hours come from. In Gatsby, hours are credited from a check-in to check-out session or from a fixed value the teacher sets per shift, and nothing counts until the teacher marks the student present. The [hours from attendance](/guides/hours-from-attendance-not-schedules) guide explains why that matters when a grade depends on the number.",
        ],
      },
      {
        heading: "What Gatsby does not do",
        body: [
          "Gatsby does not collect money, run potluck lists or invite people through social media, and it is not built for groups with no roster. If your sign-ups are mostly parents bringing snacks, a general tool is the better fit. If they are students earning hours for a class, a club or graduation, Gatsby is built for you.",
        ],
      },
    ],
    faq: [
      {
        q: "Can I move my old sign-up history into Gatsby?",
        a: "Gatsby has an importer for a SignUpGenius export that brings in past signups and hours with every row tagged, so a mistake can be undone. For other tools, write to us and we will look at your export with you.",
      },
      {
        q: "Is Gatsby free?",
        a: "Students use Gatsby free, forever, and student data is never sold, shown to another school or used for ads. Schools are free during the limited beta, and districts can write to hello@antiwhisper.com to talk about a district setup.",
      },
    ],
    related: ["signupgenius-alternative-for-schools", "modern-sign-up-software-for-schools", "track-volunteer-hours-high-school"],
  },
  {
    slug: "signupgenius-alternative-for-schools",
    title: "What is the best SignUpGenius alternative for schools?",
    description: "SignUpGenius is a fine general sign-up sheet. Here is what a school volunteer program should weigh when it needs check-in and service hours too.",
    answer:
      "The best SignUpGenius alternative for a school is the one that closes the gap between who signed up and who actually showed up, because that gap is where teachers lose their evenings retyping a clipboard. Gatsby keeps the easy sign-up that people like about SignUpGenius and adds what a school needs after it, which is roster sign-in, QR check-in and out, an hours ledger and a review queue for the teacher.",
    sections: [
      {
        heading: "What SignUpGenius does well",
        body: [
          "SignUpGenius says on its homepage that it is free to start and that the free plan includes every product, with paid plans adding higher email and text limits and the option to remove ads. It is quick to set up, families already know it, and for one-off sign-ups such as a bake sale or a conference schedule it is hard to beat.",
        ],
      },
      {
        heading: "Where school programs feel the strain",
        body: [
          "Volunteer programs that count hours need more than a filled slot. They need to know that the student came, how long they stayed, and whether a teacher agreed, and they need the total to land somewhere a grade or a graduation check can read it. When that lives outside the sign-up tool, someone exports a sheet and retypes it, usually at night.",
          "Gatsby treats the sign-up as the start of the record rather than the whole of it. A signup is a claim on a shift, a session is the scan in and the scan out, and an hours entry is a ledger row the teacher confirms, so the number a student sees is the number the teacher approved.",
        ],
      },
      {
        heading: "Bringing your SignUpGenius history with you",
        body: [
          "Switching mid-year should not cost anyone their hours. Gatsby includes an importer for a SignUpGenius export that stages the whole file for review, matches people to the roster, skips practice sign-ups, drops student phone numbers at parse time, and can be undone while it is still provisional. See [moving off paper and old sheets](/guides/move-off-paper-sign-up-sheets) for how a switch usually goes.",
        ],
      },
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
      "Modern sign-up software for a school asks students for nothing the school already knows, works in a couple of taps on a phone, enforces capacity and waitlists on its own, and carries each sign-up through to check-in and credited hours so the teacher never rebuilds the record by hand. Gatsby was designed against that list, with the calm, keyboard-fast feel of tools like Linear on the teacher's laptop and a native-feeling app on the student's phone.",
    sections: [
      {
        heading: "The student side should be almost empty",
        body: [
          "A student on Gatsby sees three things, which are the shifts they can sign up for, their own hours, and a leaderboard inside their school. Everything else is cut, because every extra screen is a question the teacher answers in the hallway. Sign-up is one tap on an open shift, a full shift offers the waitlist, and cancelling before the start is one more tap.",
        ],
      },
      {
        heading: "The teacher side should be fast, not simple",
        body: [
          "Teachers do the real work, so the console is built for speed. A command palette opens with Cmd-K and finds any setting, page or action by name, the review queue runs from the keyboard, and every bulk action comes with an undo. A shift can repeat every week and skips the school's no-school days, and the calendar shows the whole week or month at once.",
        ],
      },
      {
        heading: "The rules should live in the database",
        body: [
          "Capacity, waitlist order, double-booking and the hours ledger are enforced in Gatsby's database rather than in the screen, so two students tapping the last spot at the same moment cannot both get it, and an hour cannot be quietly edited away. That is the part of modern software you never see, and it is why the numbers can be trusted at grading time.",
        ],
      },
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
      "Students use a club sign-up sheet when it opens on their phone already signed in, shows only the shifts they can still take, and lets them see their hours afterward, so the sheet becomes something they check rather than something they are chased to fill out. In Gatsby a club advisor creates the shifts once, shares the link, and students sign up with their school account in two taps.",
    sections: [
      {
        heading: "Set up shifts, not one long list",
        body: [
          "Break the work into shifts with a time and a capacity, such as four people from 3:00 to 4:30 in room 204, rather than one open list of names. Each shift fills on its own, a full shift sends new sign-ups to its waitlist, and students can see the filled-of-capacity count before they tap.",
        ],
      },
      {
        heading: "Let the roster do the typing",
        body: [
          "Because students sign in with their school account, Gatsby already knows their name and grade, so there are no fields to fill. A shift can also be limited to certain grades, which keeps a senior-only role from filling with freshmen.",
        ],
      },
      {
        heading: "Close the loop with hours",
        body: [
          "A sheet that ends at the sign-up gives students no reason to come back. In Gatsby the student checks in with the [QR code at the door](/guides/qr-code-check-in-for-volunteers), the hours show up as waiting until the advisor confirms them, and then they count toward the goal on the student's Hours tab. That small feedback loop is what keeps a club's sign-ups alive past the first month.",
        ],
      },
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
      "To set up a volunteer sign-up for a school event, split the event into roles with their own times and headcounts, publish them where students already sign in, check people in at the door, and confirm hours afterward from the check-in record. In Gatsby an event such as a game night holds several shifts, like four people on setup from 5:00 and two on the ticket table from 6:30, and each fills and credits on its own.",
    sections: [
      {
        heading: "Plan roles with real times",
        body: [
          "Volunteers rarely work the whole event, so give each role its own start and end. Gatsby's event templates keep the roles' times relative to the event's start, so moving the start moves every role with it, and a past event can be duplicated to a new date without copying its sign-ups.",
        ],
      },
      {
        heading: "Decide how hours are credited",
        body: [
          "Each event picks a credit rule. Fixed credit gives every present volunteer the same hours for the shift, which suits a role that is either done or not. Actual credit counts the minutes between check-in and check-out, clamped to the shift, which suits open-ended help where people come and go.",
        ],
      },
      {
        heading: "Run the door, then review",
        body: [
          "On the night, put a laptop or tablet at the door in [kiosk mode](/guides/school-event-check-in) and let volunteers scan in and out. The next morning every session waits in the review queue, where you mark people present or absent and the hours land in each student's total.",
        ],
      },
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
      "A waitlist on a school sign-up should promote the first student in line the moment a spot opens, stop promoting close enough to the start that nobody is surprised by a last-minute shift, and keep waitlisted students from earning hours until they are actually in. Gatsby's waitlist does all three in the database, so the order is exact even when two people cancel at once.",
    sections: [
      {
        heading: "Order is first come, first served",
        body: [
          "When a shift is full, a new sign-up joins its waitlist in the order it arrived. When a confirmed student cancels or the teacher raises the capacity, the first student in line becomes confirmed automatically and Gatsby records when that happened.",
        ],
      },
      {
        heading: "Promotion stops before the shift",
        body: [
          "A spot that opens ten minutes before a shift is not much use to a student across campus, so promotion stops a set time before the start, two hours by default, and a school can change that in settings.",
        ],
      },
      {
        heading: "Waitlisted means not yet attending",
        body: [
          "A student still on the waitlist cannot be checked in or credited for that shift, which keeps hours honest. If the teacher wants them anyway, the teacher can give them a spot directly.",
        ],
      },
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
      "To schedule recurring volunteer shifts for a semester, define the shift once with its weekdays, time and capacity, repeat it until the end of the term, and let the software skip the days school is closed, then check the generated dates before anyone signs up. Gatsby does this in one step and builds each shift in the school's own time zone, so a shift at 3:00 stays at 3:00 across daylight saving changes.",
    sections: [
      {
        heading: "One rule, many shifts",
        body: [
          "A repeat such as every Tuesday and Thursday from 3:00 to 4:30, six students each, until the end of the term, produces one shift per date. Students sign up for the specific days they can make, which is what a recurring program like tutoring or library help actually needs.",
        ],
      },
      {
        heading: "Holidays are skipped for you",
        body: [
          "The school's no-school dates live in Gatsby's settings, and a repeating shift skips them, so nobody signs up for a Tuesday during spring break. Before you confirm, the preview marks every skipped date and every minimum day, so you see exactly what will be created.",
        ],
      },
      {
        heading: "When a single date needs an exception",
        body: [
          "A one-off date is taken exactly as typed, even on a no-school day or in the past, because sometimes a teacher needs to log a Saturday event after the fact.",
        ],
      },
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
      "Yes, when the sign-up tool signs students in with their school account and matches them to the school's roster, there is nothing left to type, and the school collects less personal data as a bonus. Gatsby works this way: a student signs in once with Google or a six-digit code sent to their school email, and every sign-up after that is a tap.",
    sections: [
      {
        heading: "Why the forms existed",
        body: [
          "General sign-up tools ask for a name, an email and a phone number because they do not know who you are. That is reasonable for a parent signing up to bring cupcakes and wasteful for a student whose school already knows their name and grade.",
        ],
      },
      {
        heading: "How roster sign-in works",
        body: [
          "The school lists its email domains and roster in Gatsby. When a student signs in, Gatsby links the account to their roster row, and someone whose address is neither on the roster nor on the school's domains is politely turned away. Codes are used instead of magic links because school mail scanners often open links before the student does and spend them.",
        ],
      },
      {
        heading: "Less data to protect",
        body: [
          "Gatsby never imports student phone numbers. A student who wants text reminders adds and confirms their own number, and teachers see only whether a student opted in, never the number itself. See [student privacy in sign-up tools](/guides/student-privacy-in-sign-up-tools).",
        ],
      },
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
      "You stop double-booking by having the sign-up system refuse a second shift that overlaps one the student already holds, at the moment they try, rather than catching it later in a report. Gatsby refuses an overlapping sign-up in its database, so it is impossible for a student to be confirmed in two places at once unless a teacher overrides it and records why.",
    sections: [
      {
        heading: "Why it matters for hours",
        body: [
          "When each sign-up counts its own scheduled time, a student signed up for a long shift and a short one inside it can show more hours than there were on the clock. Refusing the overlap up front keeps the total honest without anyone auditing it.",
        ],
      },
      {
        heading: "What happens when a shift moves",
        body: [
          "If a teacher moves a shift and it now clashes with another sign-up a student holds, Gatsby flags the pair for the teacher to resolve with a reason, rather than silently leaving the student in both.",
        ],
      },
      {
        heading: "The last spot, tapped twice",
        body: [
          "The same database rules protect capacity. When two students tap the last open spot at the same moment, one gets it and the other gets the waitlist, and a teacher cannot shrink a shift below the number already confirmed.",
        ],
      },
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
      "To move a volunteer program off paper, bring the existing roster and past hours in first, run the next shifts with sign-up and QR check-in in the new app, and keep a way to credit the occasional paper sheet so nobody is lost while habits change. Gatsby is built around that switch, with an importer for past sign-up history and Paper In for the sheets that still turn up.",
    sections: [
      {
        heading: "Start with the history",
        body: [
          "Students care most that the hours they already earned are still there. Gatsby can import a SignUpGenius export, staged for review so the teacher sees the counts and the per-person totals before anything is applied, and it can be undone while it is still provisional.",
        ],
      },
      {
        heading: "Replace the clipboard at the door",
        body: [
          "The clipboard disappears when checking in on a phone is faster than writing on paper. A laptop or tablet at the door shows a rotating QR code, students scan in and out with their phone camera, and a student without a phone types their name at the kiosk.",
        ],
      },
      {
        heading: "Keep a door open for paper",
        body: [
          "Some shifts happen off campus or when the kiosk is down. With [Paper In](/guides/paper-sign-in-sheet-to-hours), an admin photographs the paper sheet, checks the names and times Gatsby read from it, and credits them as one batch that can be undone.",
        ],
      },
    ],
    faq: [
      {
        q: "How long does a switch take?",
        a: "It depends on the size of your roster and history. Write to hello@antiwhisper.com and we will plan it with you.",
      },
    ],
    related: ["paper-sign-in-sheet-to-hours", "signupgenius-alternative-for-schools", "school-event-check-in"],
  },
];
