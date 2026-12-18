import type { Guide } from "../types";

export const HOURS: Guide[] = [
  {
    slug: "track-volunteer-hours-high-school",
    title: "What is the best way to track volunteer hours in high school?",
    description: "The most reliable way to track high school volunteer hours is to record them from check-in and check-out and have a teacher confirm them. Here is how that works.",
    answer:
      "The best way to track volunteer hours in high school is to record them at the moment they happen, from a student's own check-in and check-out, and to have a teacher confirm each one before it counts, so the total a student sees is never a guess or a retyped sheet. Gatsby works this way from sign-up to grade, and students can watch their hours move toward the term goal on their phone.",
    sections: [
      {
        heading: "Record time in and time out, not just the sign-up",
        body: [
          "A sign-up says a student meant to come. A scan in at the door and a scan out when they leave says they came and how long they stayed. Gatsby credits hours either from those minutes, clamped to the shift, or from a fixed value the teacher sets for the shift.",
        ],
      },
      {
        heading: "Let a teacher confirm every hour",
        body: [
          "Each finished session waits in the teacher's review queue until it is marked present or absent. Sessions that look unusual, such as one closed automatically because the student forgot to check out, are flagged so they are not approved by accident. The student sees the hours as waiting until then.",
        ],
      },
      {
        heading: "Keep the record permanent",
        body: [
          "Gatsby keeps hours as a ledger. A wrong entry is voided with a reason rather than deleted, so a counselor checking a graduation requirement can see what changed and why. Totals are counted per term, against a goal the school sets.",
        ],
      },
    ],
    faq: [
      {
        q: "Can students log hours from volunteering outside school?",
        a: "Yes, where the school turns on hour requests. A student sends what they did and how long, and a teacher approves or rejects it. See [logging outside hours](/guides/log-outside-volunteer-hours).",
      },
    ],
    related: ["track-community-service-hours", "verify-student-volunteer-hours", "volunteer-hours-tracking-app-for-schools"],
  },
  {
    slug: "track-community-service-hours",
    title: "How do students track their community service hours?",
    description: "Students track community service hours best when the hours appear on their phone automatically after each shift. Here is what that looks like.",
    answer:
      "Students track community service hours most reliably when they do not have to track them at all, because the hours appear on their phone after each shift from their own check-in and the teacher's approval. In Gatsby, a student's Hours tab shows the term total against the school's goal, each shift as waiting, credited or absent, and a way to ask about anything that looks wrong.",
    sections: [
      {
        heading: "What the student sees",
        body: [
          "The Hours tab leads with one number, the hours credited this term, and a bar toward the goal, with hours still waiting for a teacher drawn just after it. Below that is every shift, newest first, and earlier terms are kept so nothing disappears when a new term starts.",
        ],
      },
      {
        heading: "What the student does",
        body: [
          "They sign up for a shift, scan the code at the door when they arrive and again when they leave, and that is it. If a shift shows the wrong hours, they tap it and send a short note, which lands with the teacher rather than in a lost email.",
        ],
      },
      {
        heading: "Outside service",
        body: [
          "Community service done outside school programs can be submitted as an hour request where the school allows it, and it counts once a teacher approves it.",
        ],
      },
    ],
    faq: [
      {
        q: "Do hours carry over between terms?",
        a: "Each term is counted on its own against the school's goal, and earlier terms stay visible on the Hours tab.",
      },
    ],
    related: ["track-volunteer-hours-high-school", "log-outside-volunteer-hours", "volunteer-hours-leaderboard"],
  },
  {
    slug: "verify-student-volunteer-hours",
    title: "How do teachers verify student volunteer hours?",
    description: "Teachers verify volunteer hours fastest from a review queue built on check-in records, with suspicious sessions flagged before they are approved.",
    answer:
      "Teachers verify student volunteer hours most reliably by reviewing a record made at the door, the student's own check-in and check-out, rather than a form the student filled in afterward, and by having anything unusual flagged before it is approved. Gatsby gives the teacher one review queue where every session can be marked present or absent from the keyboard, and no hour counts until it is.",
    sections: [
      {
        heading: "What gets flagged",
        body: [
          "Gatsby marks a session as needing attention when it was closed automatically because the student never checked out, when the student was added as a walk-in, or when the check-in came from a fixed poster code rather than the rotating one. Bulk approval skips flagged sessions unless the teacher includes them on purpose, and says why each one was skipped.",
        ],
      },
      {
        heading: "Choosing how much to credit",
        body: [
          "For a flagged session the teacher picks the credit, either the scheduled hours, the actual minutes or a custom number, and the choice is written to the ledger with who made it.",
        ],
      },
      {
        heading: "When a student disagrees",
        body: [
          "A student who thinks a shift was credited wrong can send a note from their Hours tab, and it comes back to the teacher as its own item to decide. See [fast review from the keyboard](/guides/teacher-review-volunteer-hours-fast).",
        ],
      },
    ],
    faq: [
      {
        q: "Can I skip reviewing clean check-ins?",
        a: "A school can turn on a setting that treats clean check-ins as present, so only flagged sessions need a decision.",
      },
    ],
    related: ["teacher-review-volunteer-hours-fast", "forgot-to-check-out", "stop-buddy-check-ins"],
  },
  {
    slug: "hours-from-attendance-not-schedules",
    title: "Why should volunteer hours come from check-in times instead of the schedule?",
    description: "Hours computed from a schedule credit no-shows and double count overlaps. Hours from check-in times credit what actually happened.",
    answer:
      "Volunteer hours should come from check-in and check-out times because a schedule only records what was planned, so hours built from it can credit a student who never came, double count overlapping shifts, and miss the student who stayed late to help. Gatsby credits hours from what happened at the door, or from a fixed value per shift for the student a teacher marks present, and the teacher's confirmation decides either way.",
    sections: [
      {
        heading: "Three ways schedule-based hours go wrong",
        body: [
          "A no-show still has a filled slot, so unless someone removes it by hand the hours report counts it. Two overlapping sign-ups each count their full length, so a long shift with a short one inside it adds up to more hours than the clock allows. And the student who stayed an extra hour gets the scheduled time and nothing more.",
        ],
      },
      {
        heading: "Fixed credit still has its place",
        body: [
          "Some roles are worth the same no matter how long they take, such as running a booth for a game. Gatsby lets each event choose fixed credit, but only for students the teacher marks present, so a no-show still earns nothing.",
        ],
      },
      {
        heading: "Actual credit for open-ended help",
        body: [
          "For tutoring or after-school help, actual credit counts the minutes between check-in and check-out, clamped to the shift window so an open session cannot pile up hours overnight.",
        ],
      },
    ],
    faq: [
      {
        q: "What if a student forgets to check out?",
        a: "The session closes on its own after the shift with no credit and lands in front of the teacher. See [forgotten check-outs](/guides/forgot-to-check-out).",
      },
    ],
    related: ["forgot-to-check-out", "stop-double-booking-volunteers", "track-volunteer-hours-high-school"],
  },
  {
    slug: "service-hours-canvas-grade",
    title: "How do you turn service hours into a Canvas grade?",
    description: "How Gatsby turns confirmed service hours into a score in a Canvas course, with a preview, a teacher's confirmation and an undo.",
    answer:
      "To turn service hours into a Canvas grade, compute a score from each student's confirmed hours, preview what would change in the gradebook, and write the scores only after the teacher confirms, so a grade is never posted by surprise. Gatsby connects to a school's Canvas course this way, writing only to hours assignments it created itself and only after the teacher confirms the batch, and the batch can be undone.",
    sections: [
      {
        heading: "Only confirmed hours count",
        body: [
          "The score is built from hours a teacher has approved for that term, never from sign-ups or hours still waiting, so the grade matches what the teacher already checked.",
        ],
      },
      {
        heading: "Preview, confirm, then write",
        body: [
          "Before anything is sent, Gatsby compares what Canvas holds with what it would send and sorts each student into new, up, down or unchanged, and it flags a student whose Canvas score was changed by hand since Gatsby last wrote it. Nothing reaches Canvas until the teacher confirms, and a hand-edited score is left alone by default.",
        ],
      },
      {
        heading: "Absolute scores and an undo",
        body: [
          "Gatsby writes the score itself rather than adding to it, so a retry leaves the same grade, and an undo puts back exactly what Canvas held before the batch, blanks included.",
        ],
      },
    ],
    faq: [
      {
        q: "Will Gatsby change my other Canvas assignments?",
        a: "No. It only writes to the hours assignments it created in the course the school connects, and never edits any other assignment.",
      },
    ],
    related: ["verify-student-volunteer-hours", "track-volunteer-hours-high-school", "correct-volunteer-hours"],
  },
  {
    slug: "nhs-key-club-service-hours",
    title: "How can NHS, Key Club and other service club advisors track members' hours?",
    description: "Service club advisors can track members' hours with shifts, QR check-in and a review queue scoped to their own club. Here is how.",
    answer:
      "Service club advisors track members' hours best with their own shifts, check-in at the door and a review queue that shows only their club, so each advisor confirms their members' hours without wading through the whole school. Gatsby lets a school admin give an advisor access to just their own group, and every member's total updates on their phone as hours are confirmed.",
    sections: [
      {
        heading: "One school, many programs",
        body: [
          "A school admin can grant a staff member a single capability, such as planning shifts or reviewing hours, over one group or one event, with an optional end date. Advisors run their club, and a revoked grant leaves a record of who had what access and when.",
        ],
      },
      {
        heading: "Your club's requirements stay yours",
        body: [
          "Each organization sets its own service expectations, and Gatsby does not claim to know them. What it gives an advisor is a clean, confirmed record of who served, when and for how long, which is what any requirement is checked against.",
        ],
      },
      {
        heading: "Hours from outside the club",
        body: [
          "Members who serve elsewhere can submit an [hour request](/guides/log-outside-volunteer-hours) where the school allows it, which the advisor approves or rejects.",
        ],
      },
    ],
    faq: [
      {
        q: "Can students see other clubs' members?",
        a: "Students see only their own hours and a leaderboard inside their school's roster, which the school can limit to their grade or turn off.",
      },
    ],
    related: ["club-sign-up-sheet", "log-outside-volunteer-hours", "volunteer-hours-leaderboard"],
  },
  {
    slug: "correct-volunteer-hours",
    title: "How do you correct a student's volunteer hours without losing the record?",
    description: "Correct volunteer hours by voiding with a reason and adding a new entry, so every change is traceable. Here is how Gatsby's hours ledger works.",
    answer:
      "You correct a student's volunteer hours by voiding the wrong entry with a reason and recording the right one, never by editing or deleting the old number, so anyone who checks later can see what changed, who changed it and why. Gatsby keeps hours as a ledger that refuses silent edits and deletes, and every manual change carries a reason.",
    sections: [
      {
        heading: "Why a ledger",
        body: [
          "Hours often feed a grade, a graduation requirement or an award, and a number that can be quietly changed is a number nobody can defend. A ledger makes every change an addition, which is how a bank statement stays trustworthy.",
        ],
      },
      {
        heading: "Bulk changes come with undo",
        body: [
          "Adding hours to a group, removing students from a shift or reviewing a whole shift runs as one batch. Each row succeeds or is skipped on its own, and the whole batch can be undone once with a reason.",
        ],
      },
      {
        heading: "Removing a signup",
        body: [
          "Removing a student from a shift asks for a reason and voids any hours that signup earned, so a removed student cannot keep credit by accident.",
        ],
      },
    ],
    faq: [
      {
        q: "Can I see who changed a student's hours?",
        a: "Yes. Every ledger entry records who created it, and a voided entry keeps its reason.",
      },
    ],
    related: ["verify-student-volunteer-hours", "service-hours-canvas-grade", "paper-sign-in-sheet-to-hours"],
  },
  {
    slug: "volunteer-hours-leaderboard",
    title: "Should schools show students a volunteer hours leaderboard?",
    description: "A volunteer hours leaderboard can motivate students if it stays inside the school's roster and the school controls what it shows.",
    answer:
      "A volunteer hours leaderboard can motivate students, as long as it stays private to the school's own roster and the school decides how much it shows, from full ranks to grade-only to off. Gatsby's leaderboard ranks students by confirmed hours, is visible only to signed-in students and staff on the roster, and never appears on a public page.",
    sections: [
      {
        heading: "Private by design",
        body: [
          "Names appear only to people signed in and verified on that school's roster. There is no public or guest view, and one school never sees another's students.",
        ],
      },
      {
        heading: "The school sets the scope",
        body: [
          "A school can show the whole school or only a student's own grade, can hide rank numbers, or can turn the leaderboard off entirely. Ties share a rank, and a student's own row is pinned so they can always find themselves.",
        ],
      },
      {
        heading: "Only confirmed hours rank",
        body: [
          "Ranks come from hours a teacher approved, so signing up for a lot of shifts and skipping them does not move anyone up.",
        ],
      },
    ],
    faq: [
      {
        q: "Can the leaderboard be turned off?",
        a: "Yes. It is a school setting, and turning it off removes the tab for students.",
      },
    ],
    related: ["track-community-service-hours", "student-privacy-in-sign-up-tools", "nhs-key-club-service-hours"],
  },
  {
    slug: "log-outside-volunteer-hours",
    title: "How do students log volunteer hours from outside school?",
    description: "Students can submit outside volunteer hours as a request that a teacher approves, keeping one trusted total.",
    answer:
      "Students log volunteer hours from outside school by submitting what they did and for how long as a request, which a teacher approves or rejects before it joins their total, so outside service and school shifts end up in one trusted number. In Gatsby that request lives on the student's Hours tab, and the school decides whether to allow it.",
    sections: [
      {
        heading: "How a request works",
        body: [
          "The student describes the activity and the hours, and sends it. It appears on their Hours tab as waiting, and in the teacher's queue as something to decide. Approved hours count like any other confirmed hours, and a rejected request does not.",
        ],
      },
      {
        heading: "The school stays in control",
        body: [
          "Hour requests are a setting. A program that only counts its own shifts can leave them off, and students then see only the hours from shifts they worked.",
        ],
      },
    ],
    faq: [
      {
        q: "Can students attach proof?",
        a: "Not today. A request carries a description and an amount, and the teacher decides, asking the student for more if needed.",
      },
    ],
    related: ["track-community-service-hours", "verify-student-volunteer-hours", "nhs-key-club-service-hours"],
  },
  {
    slug: "paper-sign-in-sheet-to-hours",
    title: "How do you turn a paper sign-in sheet into volunteer hours without retyping it?",
    description: "Photograph a paper sign-in sheet, check the names and times read from it, and credit the hours as one undoable batch.",
    answer:
      "You turn a paper sign-in sheet into volunteer hours without retyping it by photographing the sheet, letting software read the names and times, checking each row against the roster, and crediting the result as one batch you can undo. Gatsby's Paper In does this for admins, and nothing is credited until the admin presses Credit.",
    sections: [
      {
        heading: "How Paper In works",
        body: [
          "The admin picks a shift that has already started and takes or uploads a photo of its sheet. Gatsby reads each written name and time and matches the name to the roster, marking each row as matched, worth a check, or needing a pick from a short list.",
        ],
      },
      {
        heading: "One batch, one undo",
        body: [
          "Pressing Credit writes all the rows as one batch, which the usual undo reverses in one step. A student the kiosk already credited for that shift is skipped rather than paid twice.",
        ],
      },
      {
        heading: "What happens to the photo",
        body: [
          "The photo is shrunk in the browser, sent once to be read, and never saved to storage, the database or a log. Each school gets 30 scans a month.",
        ],
      },
    ],
    faq: [
      {
        q: "Who can use Paper In?",
        a: "Only admins, because it credits hours directly.",
      },
    ],
    related: ["move-off-paper-sign-up-sheets", "correct-volunteer-hours", "school-event-check-in"],
  },
  {
    slug: "volunteer-hours-tracking-app-for-schools",
    title: "What should a school look for in a volunteer hours tracking app?",
    description: "A fair checklist for choosing a volunteer hours tracking app for a school, and how dedicated hours trackers and Gatsby differ.",
    answer:
      "A school should look for a volunteer hours tracking app that records hours from real attendance, lets a teacher confirm them quickly, keeps a permanent record, protects student data, and is pleasant enough that students actually open it. Several products cover parts of this list, and Gatsby's angle is to put sign-ups, check-in and hours in one app that feels as fast as modern software.",
    sections: [
      {
        heading: "Dedicated hours trackers",
        body: [
          "Tools such as MobileServe and Track It Forward focus on logging and verifying hours. At the time of writing, MobileServe's public pricing lists K-12 plans per user with a one-time implementation fee, and Track It Forward's pricing page lists tiers per 100 users, a free plan for very small groups, and a check-in kiosk on its Advanced tier. They are established products, and a school should compare their current pages directly.",
        ],
      },
      {
        heading: "The checklist",
        body: [
          "Ask whether hours come from check-in and check-out or from a form filled in later, whether a teacher can review a week of sessions in minutes, whether mistakes are voided with a reason or quietly edited, whether students sign in with the school account they already have, and whether the vendor promises never to sell or advertise with student data.",
        ],
      },
      {
        heading: "Where Gatsby fits",
        body: [
          "Gatsby answers yes to each of those, and adds the sign-up side, so a program does not stitch a sign-up sheet to a separate hours tracker. It is newer than the products above and focused on schools, which means it does fewer things and tries to do them very well.",
        ],
      },
    ],
    faq: [
      {
        q: "Is Gatsby free for students?",
        a: "Yes, forever. Schools are free during the limited beta, districts can write to hello@antiwhisper.com, and student data is never sold, shown to another school or used for ads.",
      },
    ],
    related: ["track-volunteer-hours-high-school", "signup-com-alternative", "student-privacy-in-sign-up-tools"],
  },
];
