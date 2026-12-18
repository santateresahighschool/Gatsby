import type { Guide } from "../types";

export const CHECKIN: Guide[] = [
  {
    slug: "school-event-check-in",
    title: "What is the easiest way to check students in at a school event?",
    description: "The easiest school event check-in is a screen at the door with a QR code students scan on their own phones, with a type-your-name fallback.",
    answer:
      "The easiest way to check students in at a school event is a laptop or tablet at the door showing a QR code that students scan with their own phone camera, with a type-your-name option for anyone without a phone, so the line moves and nobody transcribes a clipboard afterward. Gatsby's kiosk works this way, and every check-in lands directly in the teacher's review queue.",
    sections: [
      {
        heading: "Setting up the door",
        body: [
          "A teacher pairs a device to a room with a six-digit code, and from then on the kiosk shows whichever shift is live in that room, or the next one when none is. The kiosk menu sits behind a PIN, so a curious student cannot change rooms or check in their friends.",
        ],
      },
      {
        heading: "Scanning in and out",
        body: [
          "Students scan once when they arrive and again when they leave. Check-in opens a set time before the shift, 15 minutes by default, and a phone that fires the link twice does not check the student straight back out.",
        ],
      },
      {
        heading: "After the event",
        body: [
          "There is nothing to transcribe. Every session is already in the review queue, and the teacher marks people present from the keyboard. See [fast review](/guides/teacher-review-volunteer-hours-fast).",
        ],
      },
    ],
    faq: [
      {
        q: "Does the kiosk need special hardware?",
        a: "No. Any laptop, tablet or projector with a browser works.",
      },
    ],
    related: ["qr-code-check-in-for-volunteers", "check-in-without-a-phone", "stop-buddy-check-ins"],
  },
  {
    slug: "qr-code-check-in-for-volunteers",
    title: "How does QR code check-in work for student volunteers?",
    description: "QR check-in for student volunteers: a rotating code at the door, a scan on the student's phone, and hours from the time in and out.",
    answer:
      "QR code check-in for student volunteers works by showing a code at the door that the student scans with their phone camera when they arrive and again when they leave, which records both times against their sign-up and becomes their hours once a teacher confirms. In Gatsby the code changes every 30 seconds, so a photo of it shared in a group chat stops working almost immediately.",
    sections: [
      {
        heading: "What the student does",
        body: [
          "Point the camera at the code and tap the link. If they are not signed in yet, Gatsby remembers the time they scanned, signs them in, and checks them in at that time, so a slow sign-in does not cost them minutes.",
        ],
      },
      {
        heading: "What gets recorded",
        body: [
          "Each check-in records the time and how it happened, whether by the rotating code, a fixed room poster, the kiosk's typed-name option or a teacher. A scan from a fixed poster is accepted but flagged for review, since a poster can be photographed.",
        ],
      },
      {
        heading: "Moving between rooms",
        body: [
          "A student who scans into a second room while still checked in elsewhere is checked out of the first at that moment, so their time is never counted twice.",
        ],
      },
    ],
    faq: [
      {
        q: "Does the student need to install an app?",
        a: "No. The scan opens Gatsby in the browser, and students can add it to their home screen if they like.",
      },
    ],
    related: ["stop-buddy-check-ins", "school-event-check-in", "forgot-to-check-out"],
  },
  {
    slug: "stop-buddy-check-ins",
    title: "How do you stop students from checking in for their friends?",
    description: "Stop buddy check-ins with a code that rotates every 30 seconds, one device per student per shift, and flags for anything unusual.",
    answer:
      "You stop students from checking in for friends by making the check-in code expire faster than it can be shared, tying each check-in to the student's own signed-in account, and limiting each phone to one student per shift. Gatsby does all three, and anything that still looks odd is flagged for the teacher rather than silently credited.",
    sections: [
      {
        heading: "A code that will not travel",
        body: [
          "The kiosk code changes every 30 seconds, and the server accepts only the current window and the one before it, so a screenshot is useless by the time it reaches a group chat.",
        ],
      },
      {
        heading: "One phone, one student",
        body: [
          "A device can check in only one student per shift, so a friend cannot sign out and check in a second person on the same phone. A teacher can clear a device with a reason if a student genuinely borrowed one.",
        ],
      },
      {
        heading: "Flags instead of accusations",
        body: [
          "Poster scans, walk-ins and auto-closed sessions are marked for review, so the teacher looks at them on purpose. A school can also list its network so a poster scan from off campus is flagged, though never refused, because school Wi-Fi is not reliable enough to lock students out.",
        ],
      },
    ],
    faq: [
      {
        q: "Is location tracked?",
        a: "No. Gatsby does not record the location of the kiosk or the student's phone for check-in.",
      },
    ],
    related: ["qr-code-check-in-for-volunteers", "verify-student-volunteer-hours", "student-privacy-in-sign-up-tools"],
  },
  {
    slug: "forgot-to-check-out",
    title: "What happens when a student forgets to check out of a volunteer shift?",
    description: "A forgotten check-out should not pay for the whole shift. Here is how Gatsby closes the session and lets the teacher decide.",
    answer:
      "When a student forgets to check out, the session should close on its own without granting open-ended hours and go to the teacher to decide, rather than quietly paying the full shift. In Gatsby the session closes after the shift ends with no credit, it is flagged in the teacher's queue, and the student can say when they actually left for the teacher to accept.",
    sections: [
      {
        heading: "Closed, not credited",
        body: [
          "A background job closes stale sessions once the shift and a short grace period have passed, with zero credit and a flag. The student sees the shift as waiting rather than credited.",
        ],
      },
      {
        heading: "The student answers, the teacher decides",
        body: [
          "The student can give the time they left, which must fall after their check-in and no later than the shift's end. The teacher accepts it, and the hours are credited through the same rule as every other session.",
        ],
      },
    ],
    faq: [
      {
        q: "Can the teacher just credit the full shift?",
        a: "Yes. When reviewing a flagged session the teacher can choose the scheduled hours, the actual minutes or a custom amount.",
      },
    ],
    related: ["hours-from-attendance-not-schedules", "verify-student-volunteer-hours", "qr-code-check-in-for-volunteers"],
  },
  {
    slug: "check-in-without-a-phone",
    title: "How do students without a phone check in to a volunteer shift?",
    description: "Students without a phone check in by typing their name at the kiosk, or a teacher checks them in by hand.",
    answer:
      "Students without a phone check in by typing their name on the kiosk at the door, and a teacher can always add or fix a session by hand, so no student is shut out of earning hours because of what is in their pocket. In Gatsby the typed-name option is a real button on the kiosk, behind the same PIN that protects its menu.",
    sections: [
      {
        heading: "How typing a name works",
        body: [
          "After the kiosk is unlocked, the student types at least three letters and picks themselves from at most five matches among the people signed up for the live shift, or from the whole roster for a drop-in event. The check-in is recorded as a kiosk check-in so the teacher knows how it happened.",
        ],
      },
      {
        heading: "The teacher as the last fallback",
        body: [
          "A teacher can check any student in or out, or set the times on a session, from the console, and that change is recorded with who made it.",
        ],
      },
    ],
    faq: [
      {
        q: "Can a student type someone else's name?",
        a: "The option sits behind the kiosk PIN, so it is used with a teacher or officer present, and each typed check-in is labeled as such for review.",
      },
    ],
    related: ["school-event-check-in", "drop-in-tutoring-attendance", "stop-buddy-check-ins"],
  },
  {
    slug: "drop-in-tutoring-attendance",
    title: "How do you track attendance for drop-in after-school tutoring?",
    description: "Track drop-in tutoring attendance by letting any rostered student check in without signing up first, and credit actual minutes.",
    answer:
      "You track attendance for drop-in tutoring by letting any student on the roster check in without signing up in advance, recording when they arrive and leave, and crediting the actual minutes, so the program counts who really came. Gatsby supports this with drop-in events, where a check-in creates the sign-up on the spot.",
    sections: [
      {
        heading: "Drop-in events",
        body: [
          "Mark the event as drop-in and schedule it on the days it runs. Students walk in, scan the code, and Gatsby creates their sign-up and session at the same time.",
        ],
      },
      {
        heading: "Credit the time actually spent",
        body: [
          "Drop-in help suits actual credit, which counts the minutes between check-in and check-out within the session window. A student who stays twenty minutes gets twenty minutes.",
        ],
      },
    ],
    faq: [
      {
        q: "Can drop-in events repeat?",
        a: "Yes. Schedule them every week until the end of the term and no-school days are skipped. See [recurring shifts](/guides/recurring-volunteer-shifts).",
      },
    ],
    related: ["recurring-volunteer-shifts", "check-in-without-a-phone", "hours-from-attendance-not-schedules"],
  },
  {
    slug: "volunteer-shift-reminders",
    title: "How do you remind students about their volunteer shifts?",
    description: "Remind students about volunteer shifts with calendar alerts and app notifications, because students rarely read school email.",
    answer:
      "The reminders that reach students are the ones on their phone, not in their school inbox, so the best approach is to put each shift in their calendar with alerts and to send a notification before it starts. Gatsby offers an add-to-calendar button with alerts a day and two hours before the shift, and a Remind me switch for push notifications.",
    sections: [
      {
        heading: "Calendar alerts work everywhere",
        body: [
          "After a student is confirmed, Gatsby offers a Google Calendar link and a calendar file that works in any calendar app, with the time in the school's time zone and the place in the event. This needs no extra sign-up, so it works on every phone.",
        ],
      },
      {
        heading: "Push notifications",
        body: [
          "Students who turn on Remind me get a notification a day before and two hours before each confirmed shift, once each. On an iPhone this works after Gatsby is added to the home screen, so the switch only appears where the phone supports it.",
        ],
      },
      {
        heading: "Texts, where a school turns them on",
        body: [
          "Gatsby can also text reminders to students who add and confirm their own number, sent only during daytime hours and always with a way to stop.",
        ],
      },
    ],
    faq: [
      {
        q: "Does Gatsby email reminders?",
        a: "No. Email is used for sign-in codes, and reminders go where students actually look.",
      },
    ],
    related: ["sign-up-waitlist", "student-privacy-in-sign-up-tools", "club-sign-up-sheet"],
  },
  {
    slug: "student-privacy-in-sign-up-tools",
    title: "What should schools check about student privacy in a sign-up tool?",
    description: "A short privacy checklist for school sign-up and hours tools, covering data collected, ads, sharing and deletion.",
    answer:
      "Schools should check that a sign-up tool collects only what the activity needs, never sells or advertises with student data, keeps one school's students invisible to everyone else, and lets a parent or student ask for data to be corrected or deleted. Gatsby's [privacy policy](/privacy) commits to each of these, and students are free forever.",
    sections: [
      {
        heading: "What Gatsby collects",
        body: [
          "Roster details from the school, shift activity such as sign-ups and check-in times, the hours credited, and a phone number only if a student chooses to add one. Gatsby does not collect home addresses, precise location, payment details or Social Security numbers.",
        ],
      },
      {
        heading: "What it never does",
        body: [
          "No advertising, no analytics trackers, no selling data, and no showing one school's students to another. Phone numbers are readable only by the student and the server that sends texts, and teachers see only whether a student opted in.",
        ],
      },
      {
        heading: "Who is in charge",
        body: [
          "The school decides to use Gatsby and directs how it is used, and Antiwhisper runs it on the school's behalf. Requests to see, correct or delete data go to hello@antiwhisper.com and are answered within 30 days.",
        ],
      },
    ],
    faq: [
      {
        q: "Does Gatsby use student data to train AI?",
        a: "No. Google user data is never used to train AI models, and the photos read by Paper In are never stored.",
      },
    ],
    related: ["sign-up-without-collecting-student-info", "volunteer-hours-leaderboard", "stop-buddy-check-ins"],
  },
  {
    slug: "teacher-review-volunteer-hours-fast",
    title: "How fast can a teacher review a week of volunteer check-ins?",
    description: "Review volunteer check-ins from the keyboard, one card at a time, with bulk actions and undo, so a week of hours takes minutes.",
    answer:
      "A teacher can review a week of volunteer check-ins in minutes when the queue runs from the keyboard, unusual sessions are flagged in advance, and a whole shift can be approved at once with an undo behind it. Gatsby's review queue is built for that: one key marks present, another marks absent, and a mistake is one undo away.",
    sections: [
      {
        heading: "Left hand on the keys",
        body: [
          "Review uses the W, A, S and D keys, with D for present, A for absent, and W and S to move between cards. Shift with D approves the rest of the shift at once, and Z undoes. A clean card commits on one key, while a flagged card opens the credit choice first.",
        ],
      },
      {
        heading: "Built not to misfire",
        body: [
          "A held key does not sweep through the queue, and a short pause after each new card stops a double tap from deciding a card the teacher has not seen.",
        ],
      },
      {
        heading: "Search for everything else",
        body: [
          "Cmd-K opens a palette that finds any page, setting or action by name, so a teacher never has to remember where something lives.",
        ],
      },
    ],
    faq: [
      {
        q: "Can I use a mouse instead?",
        a: "Yes. Every key has a button, and on a phone cards can be swiped.",
      },
    ],
    related: ["verify-student-volunteer-hours", "correct-volunteer-hours", "modern-sign-up-software-for-schools"],
  },
];
