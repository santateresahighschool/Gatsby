import type { Guide } from "../types";

export const HOURS: Guide[] = [
  {
    slug: "track-volunteer-hours-high-school",
    title: "What is the best way to track volunteer hours in high school?",
    description: "The most reliable way to track high school volunteer hours is to record them from check-in and check-out and have a teacher confirm them. Here is how that works.",
    answer:
      "The best way to track volunteer hours in high school is to record them at the moment they happen, from a student's own check-in and check-out, and to have a teacher confirm each one before it counts, so the total a student sees is never a guess or a retyped sheet. The steps below work for any school, whatever tool it uses.",
    sections: [
      {
        heading: "Record time in and time out, not just the sign-up",
        body: [
          "A sign-up says a student meant to come, while a scan in at the door and a scan out when they leave says they came and how long they stayed. Hours built on that record hold up when someone asks later, because nobody had to remember anything.",
        ],
      },
      {
        heading: "Choose how hours are credited",
        body: [
          "Decide per shift whether hours come from the minutes a student was actually there or from a fixed value the teacher sets, since a booth at a game and an afternoon of tutoring are not the same kind of work. Whichever you pick, bound the minutes to the shift so an open session cannot pile up hours overnight.",
        ],
      },
      {
        heading: "Let a teacher confirm every hour",
        body: [
          "Have each finished session wait in a review queue until a teacher marks the student present or absent, and flag anything unusual, such as a session closed automatically because the student forgot to check out, so it is not approved by accident. Students should see their hours as waiting until then.",
        ],
      },
      {
        heading: "Keep the record permanent and count it per term",
        body: [
          "Fix a wrong entry by voiding it with a reason rather than deleting it, so a counselor checking a graduation requirement can see what changed and why. Count totals per term against a goal the school sets, which makes progress easy to read for students and easy to audit for staff.",
        ],
      },
    ],
    fits: [
      "Gatsby works this way from sign-up to grade. Students scan in and out at the door, and Gatsby credits hours either from those minutes, clamped to the shift, or from a fixed value the teacher sets for the shift.",
      "Each finished session waits in the teacher's review queue until it is marked present or absent, with unusual sessions flagged, and the student sees the hours as waiting until then. Gatsby keeps hours as a ledger where a wrong entry is voided with a reason rather than deleted, totals are counted per term against the school's goal, and students can watch their hours move toward that goal on their phone.",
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
      "Students track community service hours most reliably when they do not have to track them at all, because the hours appear on their phone after each shift from their own check-in and the teacher's approval. What a student needs from the tool is a clear running total, a view of every shift, and a way to ask about anything that looks wrong.",
    sections: [
      {
        heading: "Sign up, then check in and out",
        body: [
          "The student's whole job should be to sign up for a shift and to scan at the door when they arrive and again when they leave. Everything after that, from the minutes to the credit, should happen without them keeping a log of their own.",
        ],
      },
      {
        heading: "Show one number and what is still waiting",
        body: [
          "Lead with the hours credited this term and a bar toward the goal, and show hours still waiting for a teacher just after it, so a student can tell the difference between hours earned and hours pending. Below that, list every shift newest first.",
        ],
      },
      {
        heading: "Give students a way to question an entry",
        body: [
          "If a shift shows the wrong hours, the student should be able to tap it and send a short note that lands with the teacher, rather than in a lost email. A question that arrives attached to the shift is far easier to settle than one that arrives as a hallway conversation.",
        ],
      },
      {
        heading: "Keep earlier terms and outside service",
        body: [
          "Keep earlier terms visible so nothing disappears when a new term starts, and let students submit community service done outside school programs as a request where the school allows it, counted once a teacher approves it.",
        ],
      },
    ],
    fits: [
      "In Gatsby, a student's Hours tab leads with one number, the hours credited this term, and a bar toward the goal, with hours still waiting for a teacher drawn just after it. Below that is every shift, newest first, each shown as waiting, credited or absent, and earlier terms are kept so nothing disappears when a new term starts.",
      "A student signs up for a shift, scans the code at the door on arrival and departure, and taps a shift to send a short note to the teacher if the hours look wrong. Service done outside school programs can be submitted as an hour request where the school allows it, and it counts once a teacher approves it.",
    ],
    faq: [
      {
        q: "Do hours carry over between terms?",
        a: "In Gatsby each term is counted on its own against the school's goal, and earlier terms stay visible on the Hours tab.",
      },
    ],
    related: ["track-volunteer-hours-high-school", "log-outside-volunteer-hours", "volunteer-hours-leaderboard"],
  },
  {
    slug: "verify-student-volunteer-hours",
    title: "How do teachers verify student volunteer hours?",
    description: "Teachers verify volunteer hours fastest from a review queue built on check-in records, with suspicious sessions flagged before they are approved.",
    answer:
      "Teachers verify student volunteer hours most reliably by reviewing a record made at the door, the student's own check-in and check-out, rather than a form the student filled in afterward, and by having anything unusual flagged before it is approved. One review queue where every session can be marked present or absent keeps the job short, and no hour should count until someone has done it.",
    sections: [
      {
        heading: "Review from a record made at the door",
        body: [
          "Start from check-in and check-out records, because a teacher confirming what the door already recorded is checking a fact, while a teacher confirming a retyped form is checking a memory. Gather every finished session into one queue so a week of shifts can be cleared in a sitting.",
        ],
      },
      {
        heading: "Flag what looks unusual before approving",
        body: [
          "Mark a session as needing attention when it was closed automatically because the student never checked out, when the student was added as a walk-in, or when the check-in used a fixed poster code instead of a rotating one. Bulk approval should skip flagged sessions unless the teacher includes them on purpose, and should say why each one was skipped.",
        ],
      },
      {
        heading: "Choose how much to credit",
        body: [
          "For a flagged session the teacher picks the credit, either the scheduled hours, the actual minutes or a custom number, and the choice should be recorded along with who made it so it can be explained later.",
        ],
      },
      {
        heading: "Handle disagreements as their own item",
        body: [
          "A student who thinks a shift was credited wrong should be able to say so from their own hours screen, and the note should come back to the teacher as a separate thing to decide. See [fast review from the keyboard](/guides/teacher-review-volunteer-hours-fast).",
        ],
      },
    ],
    fits: [
      "Gatsby gives the teacher one review queue where every session can be marked present or absent from the keyboard, and no hour counts until it is. It marks a session as needing attention when it was closed automatically, when the student was added as a walk-in, or when the check-in came from a fixed poster code rather than the rotating one.",
      "Bulk approval skips flagged sessions unless the teacher includes them on purpose, and says why each one was skipped. For a flagged session the teacher picks scheduled hours, actual minutes or a custom number, and the choice is written to the ledger with who made it, while a student's note from their Hours tab comes back as its own item to decide.",
    ],
    faq: [
      {
        q: "Can I skip reviewing clean check-ins?",
        a: "In Gatsby a school can turn on a setting that treats clean check-ins as present, so only flagged sessions need a decision.",
      },
    ],
    related: ["teacher-review-volunteer-hours-fast", "forgot-to-check-out", "stop-buddy-check-ins"],
  },
  {
    slug: "hours-from-attendance-not-schedules",
    title: "Why should volunteer hours come from check-in times instead of the schedule?",
    description: "Hours computed from a schedule credit no-shows and double count overlaps. Hours from check-in times credit what actually happened.",
    answer:
      "Volunteer hours should come from check-in and check-out times because a schedule only records what was planned, so hours built from it can credit a student who never came, double count overlapping shifts, and miss the student who stayed late to help. Attendance data fixes all three, and a teacher's confirmation decides the final number either way.",
    sections: [
      {
        heading: "Check how schedule-based hours go wrong",
        body: [
          "A no-show still has a filled slot, so unless someone removes it by hand the hours report counts it. Two overlapping sign-ups each count their full length, so a long shift with a short one inside it adds up to more hours than the clock allows, and the student who stayed an extra hour gets the scheduled time and nothing more.",
        ],
      },
      {
        heading: "Use fixed credit where the role is worth the same",
        body: [
          "Some roles are worth the same no matter how long they take, such as running a booth for a game, so it is reasonable to credit a fixed value for them. Limit that credit to students a teacher marks present, so a no-show still earns nothing.",
        ],
      },
      {
        heading: "Use actual minutes for open-ended help",
        body: [
          "For tutoring or after-school help, count the minutes between check-in and check-out, clamped to the shift window so an open session cannot pile up hours overnight.",
        ],
      },
      {
        heading: "Let a teacher confirm the result",
        body: [
          "Whichever method a shift uses, route the result through a teacher's confirmation so the number a student sees has been checked by a person who can overrule it.",
        ],
      },
    ],
    fits: [
      "Gatsby credits hours from what happened at the door, or from a fixed value per shift for the student a teacher marks present, and the teacher's confirmation decides either way. Each event chooses fixed credit or actual credit, so a game booth can pay a flat amount while tutoring pays by the minute.",
      "Actual credit counts the minutes between check-in and check-out, clamped to the shift window, and fixed credit goes only to students the teacher marks present.",
    ],
    faq: [
      {
        q: "What if a student forgets to check out?",
        a: "In Gatsby the session closes on its own after the shift with no credit and lands in front of the teacher. See [forgotten check-outs](/guides/forgot-to-check-out).",
      },
    ],
    related: ["forgot-to-check-out", "stop-double-booking-volunteers", "track-volunteer-hours-high-school"],
  },
  {
    slug: "service-hours-canvas-grade",
    title: "How do you turn service hours into a Canvas grade?",
    description: "What to do to turn confirmed service hours into a Canvas grade, and what Gatsby does today: connect a course and pull the roster, with grade writing still to come.",
    answer:
      "To turn service hours into a Canvas grade, compute a score from each student's confirmed hours, preview what would change in the gradebook, and write the scores only after the teacher confirms, so a grade is never posted by surprise. A way to undo the batch makes the whole process safe to try.",
    sections: [
      {
        heading: "Count only confirmed hours",
        body: [
          "Build the score from hours a teacher has approved for that term, never from sign-ups or hours still waiting, so the grade matches what the teacher already checked.",
        ],
      },
      {
        heading: "Preview what would change before anything is sent",
        body: [
          "Compare what the gradebook holds with what you would send and sort each student into new, up, down or unchanged. Pay particular attention to any student whose score was edited by hand in the gradebook since the last write, since overwriting a deliberate teacher edit is the fastest way to lose trust in the process.",
        ],
      },
      {
        heading: "Confirm, then write absolute scores",
        body: [
          "Send nothing until the teacher confirms the batch, and write each score as an absolute value rather than adding to what is there, so a retry leaves the same grade instead of doubling it.",
        ],
      },
      {
        heading: "Keep an undo",
        body: [
          "Keep the previous values for every row so the batch can be reversed exactly, blanks included, if something looks wrong the next morning.",
        ],
      },
    ],
    fits: [
      "Today Gatsby connects to a school's Canvas course with a teacher's own access token, checks it read-only and shows the course name and student count, and can pull the course's students into the roster from the importer. Hours are counted from teacher-approved check-ins, so the number a grade would be built from is already settled in Review.",
      "Writing scores to Canvas is not live yet, so Gatsby sends nothing to the gradebook and changes no assignment. Coming: hours kept in assignments Gatsby creates itself and writes only to, a preview of each score that the teacher confirms before anything is sent, a hand-edited score left alone by default, and an undo that puts back what Canvas held before a batch. Until then the hours total is one number a teacher can read off the student's page or the roster.",
    ],
    faq: [
      {
        q: "Will Gatsby change my Canvas gradebook?",
        a: "Not today. Connecting Canvas only reads the course, and nothing is written to it. When grade writing ships it will only touch the hours assignments Gatsby creates itself, after a preview you confirm, and never any other assignment.",
      },
    ],
    related: ["verify-student-volunteer-hours", "track-volunteer-hours-high-school", "correct-volunteer-hours"],
  },
  {
    slug: "nhs-key-club-service-hours",
    title: "How can NHS, Key Club and other service club advisors track members' hours?",
    description: "Service club advisors can track members' hours with shifts, QR check-in and a review queue scoped to their own club. Here is how.",
    answer:
      "Service club advisors track members' hours best with their own shifts, check-in at the door and a review queue that shows only their club, so each advisor confirms their members' hours without wading through the whole school. The steps below set that up for any school with several programs sharing one system.",
    sections: [
      {
        heading: "Give each advisor access to just their club",
        body: [
          "A school-wide admin should be able to grant a staff member a single capability, such as planning shifts or reviewing hours, over one group or one event, with an optional end date. That lets advisors run their club without seeing everyone else's, and a revoked grant should leave a record of who had what access and when.",
        ],
      },
      {
        heading: "Run shifts and check-in for the club",
        body: [
          "Let the advisor post the club's shifts and check members in at the door, so every member's service is recorded the same way as any other school activity and a member's total updates as hours are confirmed.",
        ],
      },
      {
        heading: "Confirm hours in a queue scoped to the club",
        body: [
          "The advisor should open a review queue that holds only their own members' sessions, so confirming a week of hours takes minutes instead of an afternoon of filtering.",
        ],
      },
      {
        heading: "Keep your organization's requirements yours",
        body: [
          "Each organization sets its own service expectations, so a tool should not pretend to know them. What it can give an advisor is a clean, confirmed record of who served, when and for how long, which is what any requirement is checked against, and members who serve elsewhere can submit an [hour request](/guides/log-outside-volunteer-hours) where the school allows it, which the advisor approves or rejects.",
        ],
      },
    ],
    fits: [
      "Gatsby lets a school admin give an advisor access to just their own group, or a single capability such as planning shifts or reviewing hours over one group or one event, with an optional end date, and a revoked grant leaves a record of who had what access and when. Every member's total updates on their phone as hours are confirmed.",
      "Gatsby does not claim to know what NHS, Key Club or any other organization requires, and gives the advisor a confirmed record of who served, when and for how long to check requirements against.",
    ],
    faq: [
      {
        q: "Can students see other clubs' members?",
        a: "In Gatsby students see only their own hours and a leaderboard inside their school's roster, which the school can limit to their grade or turn off.",
      },
    ],
    related: ["club-sign-up-sheet", "log-outside-volunteer-hours", "volunteer-hours-leaderboard"],
  },
  {
    slug: "correct-volunteer-hours",
    title: "How do you correct a student's volunteer hours without losing the record?",
    description: "Correct volunteer hours by voiding with a reason and adding a new entry, so every change is traceable. Here is how Gatsby's hours ledger works.",
    answer:
      "You correct a student's volunteer hours by voiding the wrong entry with a reason and recording the right one, never by editing or deleting the old number, so anyone who checks later can see what changed, who changed it and why. Treating hours as a ledger is what makes a correction safe instead of suspicious.",
    sections: [
      {
        heading: "Treat hours as a ledger",
        body: [
          "Hours often feed a grade, a graduation requirement or an award, and a number that can be quietly changed is a number nobody can defend. A ledger makes every change an addition, which is how a bank statement stays trustworthy.",
        ],
      },
      {
        heading: "Void the wrong entry with a reason, then add the right one",
        body: [
          "Mark the incorrect entry as void and write down why, then record the correct hours as a new entry. Both stay on the record, so the person who checks next year sees the mistake, the fix and the reason side by side.",
        ],
      },
      {
        heading: "Make bulk changes as one undoable batch",
        body: [
          "When you add hours to a group, remove students from a shift or review a whole shift, run it as one batch in which each row succeeds or is skipped on its own, and make the whole batch reversible once with a reason.",
        ],
      },
      {
        heading: "Void hours when you remove a signup",
        body: [
          "Removing a student from a shift should ask for a reason and void any hours that signup earned, so a removed student cannot keep credit by accident.",
        ],
      },
    ],
    fits: [
      "Gatsby keeps hours as a ledger that refuses silent edits and deletes, and every manual change carries a reason. A voided entry keeps its reason, and every ledger entry records who created it.",
      "Adding hours to a group, removing students from a shift and reviewing a whole shift each run as one batch in which every row succeeds or is skipped on its own, and the batch can be undone once with a reason. Removing a student from a shift asks for a reason and voids any hours that signup earned.",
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
      "A volunteer hours leaderboard can motivate students, as long as it stays private to the school's own roster and the school decides how much it shows, from full ranks to grade-only to off. Whether it helps or hurts depends on who can see it and what it counts.",
    sections: [
      {
        heading: "Decide whether your school wants one",
        body: [
          "A leaderboard suits a community that likes friendly competition and can feel unkind in one that does not, so treat it as a choice the school makes on purpose and can reverse. Being able to turn it off entirely is part of the bargain.",
        ],
      },
      {
        heading: "Keep it private to the roster",
        body: [
          "Show names only to people who are signed in and verified on that school's roster. There should be no public or guest view, and one school should never see another's students.",
        ],
      },
      {
        heading: "Let the school set the scope",
        body: [
          "Offer the whole school or only a student's own grade, let rank numbers be hidden, and let ties share a rank. Pinning a student's own row means they can always find themselves without scrolling a long list.",
        ],
      },
      {
        heading: "Rank only confirmed hours",
        body: [
          "Base ranks on hours a teacher approved, so signing up for a lot of shifts and skipping them does not move anyone up.",
        ],
      },
    ],
    fits: [
      "Gatsby's leaderboard ranks students by confirmed hours, is visible only to signed-in students and staff on the roster, and never appears on a public page. One school never sees another's students.",
      "A school can show the whole school or only a student's own grade, hide rank numbers, or turn the leaderboard off entirely, which removes the tab for students. Ties share a rank, and a student's own row is pinned so they can always find themselves.",
    ],
    faq: [
      {
        q: "Can the leaderboard be turned off?",
        a: "In Gatsby, yes. It is a school setting, and turning it off removes the tab for students.",
      },
    ],
    related: ["track-community-service-hours", "student-privacy-in-sign-up-tools", "nhs-key-club-service-hours"],
  },
  {
    slug: "log-outside-volunteer-hours",
    title: "How do students log volunteer hours from outside school?",
    description: "Students can submit outside volunteer hours as a request that a teacher approves, keeping one trusted total.",
    answer:
      "Students log volunteer hours from outside school by submitting what they did and for how long as a request, which a teacher approves or rejects before it joins their total, so outside service and school shifts end up in one trusted number. The school should decide first whether to accept them at all.",
    sections: [
      {
        heading: "Decide whether outside hours count",
        body: [
          "A program that only counts its own shifts can leave outside hours off, and students then see only the hours from shifts they worked. Make this a setting the school controls rather than an assumption built into the tool.",
        ],
      },
      {
        heading: "Collect a description and an amount",
        body: [
          "Ask the student to describe the activity and the hours and send it. It should appear on their own hours screen as waiting, and in the teacher's queue as something to decide, so neither side has to chase the other.",
        ],
      },
      {
        heading: "Have a teacher approve or reject it",
        body: [
          "Approved hours should count like any other confirmed hours, and a rejected request should not, with the teacher free to ask the student for more detail before deciding.",
        ],
      },
    ],
    fits: [
      "In Gatsby the request lives on the student's Hours tab, appears there as waiting, and lands in the teacher's queue as something to decide. Approved hours count like any other confirmed hours, and a rejected request does not.",
      "Hour requests are a school setting, so a program that only counts its own shifts can leave them off.",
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
      "You turn a paper sign-in sheet into volunteer hours without retyping it by photographing the sheet, letting software read the names and times, checking each row against the roster, and crediting the result as one batch you can undo. Nothing should be credited until a person has looked at the rows and confirmed them.",
    sections: [
      {
        heading: "Photograph the sheet",
        body: [
          "Take a clear, flat photo of the whole sheet in good light, with the names and times fully in frame. A readable photo is the single biggest factor in how many rows come back needing a manual fix.",
        ],
      },
      {
        heading: "Check each row against the roster",
        body: [
          "Read the result row by row, making sure each written name was matched to the right person on the roster, and treat any row marked as uncertain as a prompt to look at the original handwriting. Where a name could be several students, pick the right one from a short list instead of guessing.",
        ],
      },
      {
        heading: "Credit the rows as one undoable batch",
        body: [
          "Write all the rows as a single batch so one undo reverses the lot, and skip any student who was already credited for that shift by another method, so nobody is paid twice.",
        ],
      },
      {
        heading: "Decide what happens to the photo",
        body: [
          "A photo of a sign-in sheet holds students' names, so keep it only as long as it takes to read it, and prefer a tool that does not store it afterward.",
        ],
      },
    ],
    fits: [
      "Gatsby's Paper In does this for admins, and nothing is credited until the admin presses Credit. The admin picks a shift that has already started and takes or uploads a photo of its sheet, and Gatsby reads each written name and time and matches the name to the roster, marking each row as matched, worth a check, or needing a pick from a short list.",
      "Pressing Credit writes all the rows as one batch, which the usual undo reverses in one step, and a student the kiosk already credited for that shift is skipped rather than paid twice. The photo is shrunk in the browser, sent once to be read, and never saved to storage, the database or a log, and each school gets 30 scans a month.",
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
      "A school should look for a volunteer hours tracking app that records hours from real attendance, lets a teacher confirm them quickly, keeps a permanent record, protects student data, and is pleasant enough that students actually open it. Several products cover parts of this list, so the useful move is to write your own list first and hold each tool up against it.",
    sections: [
      {
        heading: "List what you need",
        body: [
          "Ask whether hours come from check-in and check-out or from a form filled in later, whether a teacher can review a week of sessions in minutes, whether mistakes are voided with a reason or quietly edited, whether students sign in with the school account they already have, and whether the vendor promises never to sell or advertise with student data.",
        ],
      },
      {
        heading: "Check each tool against the list",
        body: [
          "Tools such as MobileServe and Track It Forward focus on logging and verifying hours. At the time of writing, MobileServe's public pricing lists K-12 plans per user with a one-time implementation fee, and Track It Forward's pricing page lists tiers per 100 users, a free plan for very small groups, and a check-in kiosk on its Advanced tier. They are established products, and a school should compare their current pages directly.",
          "Also ask whether the tool handles sign-ups too, because a program that stitches a sign-up sheet to a separate hours tracker has two places for the same student to be wrong.",
        ],
      },
      {
        heading: "Switch without losing data",
        body: [
          "Before you move, export the hours you already have and keep that export, run the new tool alongside the old one for a short stretch such as a few weeks, and compare a handful of students' totals by hand. Only retire the old system once those totals agree and the teachers who review hours are comfortable with the new queue.",
        ],
      },
    ],
    fits: [
      "Gatsby answers yes to each item on that checklist, and adds the sign-up side, so a program does not stitch a sign-up sheet to a separate hours tracker. It puts sign-ups, check-in and hours in one app that feels as fast as modern software.",
      "It is newer than the products above and focused on schools, which means it does fewer things and tries to do them very well.",
    ],
    faq: [
      {
        q: "Is Gatsby free for students?",
        a: "Yes, forever. Schools are free during the limited beta, districts can write to hello@ourgatsby.com, and student data is never sold, shown to another school or used for ads.",
      },
    ],
    related: ["track-volunteer-hours-high-school", "signup-com-alternative", "student-privacy-in-sign-up-tools"],
  },
];
