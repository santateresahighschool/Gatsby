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
        heading: "Set up the door",
        body: [
          "Put a laptop, tablet or projector at the entrance of the room and open the check-in page on it, since any screen with a browser can show a code and no special hardware is needed. Lock whatever settings menu the screen has behind a PIN or keep an adult next to it, so that a curious student cannot switch rooms or check in their friends.",
        ],
      },
      {
        heading: "Let students scan in and out",
        body: [
          "Show a QR code that students scan with their own phone camera when they arrive and again when they leave, so the school gets both a start and an end time for every person. It helps to open check-in a little before the shift begins, so early arrivals are counted and the line is not all squeezed into the first minute.",
        ],
      },
      {
        heading: "Give people without a phone a way in",
        body: [
          "Add a type-your-name option beside the code so that a student with a dead battery or no phone can still be counted, and keep it behind the same PIN so it is used with a teacher or officer nearby. See [check in without a phone](/guides/check-in-without-a-phone) for how that fallback works.",
        ],
      },
      {
        heading: "Review instead of transcribing",
        body: [
          "After the event there should be nothing to copy from paper, because every check-in already exists as a record with a time attached, and the teacher only has to confirm who was really there. A review queue that works from the keyboard turns that last step into minutes, as described in [fast review](/guides/teacher-review-volunteer-hours-fast).",
        ],
      },
    ],
    fits: [
      "In Gatsby a teacher pairs a device to a room with a six-digit code, and from then on the kiosk shows whichever shift is live in that room, or the next one when none is. The kiosk menu sits behind a PIN, and any laptop, tablet or projector with a browser works.",
      "Students scan once when they arrive and again when they leave. Check-in opens a set time before the shift, 15 minutes by default, and a phone that fires the link twice does not check the student straight back out. Every session is already in the teacher's review queue, where people are marked present from the keyboard.",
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
        heading: "Show a code at the door",
        body: [
          "Display the QR code on a screen where the volunteers gather, because a code that lives on a screen can be refreshed while a printed one cannot. A code that changes every so often is far harder to share than one that never does, which matters as soon as hours are at stake.",
        ],
      },
      {
        heading: "Have the student scan on arrival and departure",
        body: [
          "The student points their camera at the code and taps the link that appears, and no app has to be installed for that to work. They scan again when they leave, so the record holds an arrival and a departure that a teacher can turn into hours once confirmed.",
        ],
      },
      {
        heading: "Record how each check-in happened",
        body: [
          "Store the time of each check-in together with the way it happened, whether by the screen's code, a fixed poster in the room, a typed name at the kiosk or a teacher entering it by hand. A scan from a fixed poster is worth accepting but also worth flagging for review, since a poster can be photographed and used from anywhere.",
        ],
      },
      {
        heading: "Handle students who move between rooms",
        body: [
          "When a student scans into a second room while still checked in to the first, close the first session at that moment rather than letting both run, so that their time is never counted twice.",
        ],
      },
    ],
    fits: [
      "Gatsby's kiosk code changes every 30 seconds, and the scan opens Gatsby in the browser, where students can add it to their home screen if they like. If a student is not signed in yet, Gatsby remembers the time they scanned, signs them in, and checks them in at that time, so a slow sign-in does not cost them minutes.",
      "Each check-in records the time and how it happened, whether by the rotating code, a fixed room poster, the kiosk's typed-name option or a teacher, and a poster scan is accepted but flagged for review. A student who scans into a second room while still checked in elsewhere is checked out of the first at that moment.",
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
        heading: "Make the code expire quickly",
        body: [
          "Use a check-in code that changes every few seconds or minutes and accept only the current one, so that a screenshot is useless by the time it reaches a group chat. A static poster is the weakest option here, because a single photo of it works from the couch at home.",
        ],
      },
      {
        heading: "Tie each check-in to the student's own account",
        body: [
          "Require students to be signed in as themselves when they scan, so the record belongs to a person and not to whoever holds the phone. A check-in that anyone can make anonymously is the one that gets shared among friends.",
        ],
      },
      {
        heading: "Allow one phone per student per shift",
        body: [
          "Limit each device to a single student during a shift, so that a friend cannot sign out and check in a second person on the same phone. Leave a teacher a way to clear a device with a reason, because a student sometimes genuinely borrows one.",
        ],
      },
      {
        heading: "Flag the odd cases instead of accusing",
        body: [
          "Mark unusual sessions for review so that the teacher looks at them on purpose, and be careful about refusing check-ins outright. School Wi-Fi and phones are too unreliable to lock a student out on a hunch, so a flag and a human decision work better than an automatic rejection.",
        ],
      },
    ],
    fits: [
      "The Gatsby kiosk code changes every 30 seconds, and the server accepts only the current window and the one before it. A device can check in only one student per shift, and a teacher can clear a device with a reason if a student genuinely borrowed one.",
      "Poster scans, walk-ins and auto-closed sessions are marked for review. A school can also list its network so a poster scan from off campus is flagged, though never refused, because school Wi-Fi is not reliable enough to lock students out.",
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
        heading: "Close the session automatically",
        body: [
          "Set up something that closes stale sessions once the shift and a short grace period have passed, so that no volunteer is left clocked in until the next morning with a runaway total. A session that never ends is worse than one that ends with a flag.",
        ],
      },
      {
        heading: "Hold the credit until someone decides",
        body: [
          "Give a forgotten check-out zero credit by default and mark it for review, because paying the whole shift teaches students that leaving without scanning costs nothing, and paying nothing silently punishes an honest mistake. The student should see the shift as waiting rather than credited, so they know it is not lost.",
        ],
      },
      {
        heading: "Let the student say when they left",
        body: [
          "Ask the student for the time they actually left, and accept only a time that falls after their check-in and no later than the end of the shift. A bounded answer keeps the honest case easy and makes it pointless to claim extra time.",
        ],
      },
      {
        heading: "Let the teacher choose the credit",
        body: [
          "The teacher then looks at the flagged session and credits the scheduled hours, the actual minutes or a custom amount, using the same rule as every other session so hours stay consistent across the school.",
        ],
      },
    ],
    fits: [
      "In Gatsby a background job closes stale sessions once the shift and a short grace period have passed, with zero credit and a flag. The student sees the shift as waiting rather than credited, and can give the time they left, which must fall after their check-in and no later than the shift's end.",
      "The teacher accepts it, and the hours are credited through the same rule as every other session. When reviewing a flagged session the teacher can choose the scheduled hours, the actual minutes or a custom amount.",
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
        heading: "Add a type-your-name option to the door screen",
        body: [
          "Put a plain typed-name path beside the QR code, so that a student with no phone, a cracked screen or a dead battery has the same route to a recorded check-in as everyone else. Fairness here is part of the design, since hours can matter for graduation or for a club.",
        ],
      },
      {
        heading: "Keep it behind an adult",
        body: [
          "Protect the option with a PIN so that it is used with a teacher or officer present, and record every typed check-in as such. Marking how each check-in happened lets the reviewer give those a second look without treating the students who use them as suspects.",
        ],
      },
      {
        heading: "Make the name search forgiving but narrow",
        body: [
          "Ask for a few letters and show a short list of matches, drawn from the people signed up for the live shift where possible, so the student picks themselves in a few taps and cannot wander through the whole school directory.",
        ],
      },
      {
        heading: "Keep the teacher as the last fallback",
        body: [
          "Let a teacher check any student in or out, or set the times on a session, from a console, and record who made the change. Some cases will always be easier to fix by hand than by any kiosk.",
        ],
      },
    ],
    fits: [
      "After the Gatsby kiosk is unlocked, the student types at least three letters and picks themselves from at most five matches among the people signed up for the live shift, or from the whole roster for a drop-in event. The check-in is recorded as a kiosk check-in so the teacher knows how it happened.",
      "A teacher can check any student in or out, or set the times on a session, from the console, and that change is recorded with who made it.",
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
        heading: "Set the program up as drop-in",
        body: [
          "Decide that students do not need to reserve a place, and schedule the program on the days it runs, so that the record reflects a standing offer and not a list of appointments. Tutoring tends to be used by exactly the students who would not plan a week ahead.",
        ],
      },
      {
        heading: "Check students in at the door",
        body: [
          "Have each student scan a code or find their name when they walk in and do the same when they leave, so the attendance record is built from arrivals and departures and not from a list that was guessed in advance.",
        ],
      },
      {
        heading: "Credit the time actually spent",
        body: [
          "Drop-in help suits crediting actual minutes, meaning the time between check-in and check-out inside the session window, so a student who stays twenty minutes gets twenty minutes and one who stays the whole afternoon gets the whole afternoon. Scheduled hours would overpay the first and may underpay the second.",
        ],
      },
      {
        heading: "Repeat it without rebuilding it",
        body: [
          "Make the program recur for the whole term so that the teacher does not have to recreate it each week, and let holidays and no-school days fall away on their own.",
        ],
      },
    ],
    fits: [
      "In Gatsby you mark the event as drop-in and schedule it on the days it runs. Students walk in and scan the code, and Gatsby creates their sign-up and session at the same time, for anyone on the roster.",
      "Actual credit counts the minutes between check-in and check-out within the session window. Drop-in events can be scheduled every week until the end of the term, with no-school days skipped.",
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
        heading: "Put every shift in their calendar",
        body: [
          "Offer a calendar link and a calendar file once a student is confirmed, with the time in the school's time zone and the place in the event, because those work in whichever calendar app a student already uses. This needs no extra sign-up, so it reaches every phone, and the calendar's own alert does the reminding.",
        ],
      },
      {
        heading: "Add a notification for the ones who want it",
        body: [
          "Let students switch on push notifications for their shifts, and send each one once at a sensible time before the start. A reminder the day before and another a couple of hours ahead covers both the planner and the forgetter without nagging anyone.",
        ],
      },
      {
        heading: "Use texts carefully, if at all",
        body: [
          "Text messages reach almost everyone, but only send them to students who added and confirmed their own number, only during daytime hours, and always with a way to stop. Anything looser turns a helpful reminder into a complaint to the front office.",
        ],
      },
      {
        heading: "Do not rely on school email",
        body: [
          "Keep email for sign-in and official notices and move reminders to the places students look, because students rarely read school email and a reminder nobody sees is the same as no reminder.",
        ],
      },
    ],
    fits: [
      "After a student is confirmed, Gatsby offers a Google Calendar link and a calendar file that works in any calendar app, with the time in the school's time zone and the place in the event, and alerts a day and two hours before the shift.",
      "Students who turn on Remind me get a notification a day before and two hours before each confirmed shift, once each. On an iPhone this works after Gatsby is added to the home screen, so the switch only appears where the phone supports it. Gatsby can also text reminders to students who add and confirm their own number, sent only during daytime hours and always with a way to stop, where a school turns them on.",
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
        heading: "List what the tool collects",
        body: [
          "Ask for the full list of data the tool gathers and hold each item up against what a sign-up and hours system actually needs, which is roster details, shift activity and the hours credited. Home addresses, precise location, payment details and Social Security numbers have no business in a volunteer sign-up tool.",
        ],
      },
      {
        heading: "Check what it never does with that data",
        body: [
          "Look for a plain statement that the tool runs no advertising, uses no analytics trackers, sells no data, and never shows one school's students to another. Phone numbers deserve special care, so find out who can read them and whether teachers see the number itself or only that a student opted in.",
        ],
      },
      {
        heading: "Find out who is in charge",
        body: [
          "Confirm that the school decides to use the tool and directs how it is used, with the vendor acting on the school's behalf, because that is what keeps the school accountable to families and the vendor accountable to the school.",
        ],
      },
      {
        heading: "Test the correction and deletion path",
        body: [
          "Ask how a parent or student can see, correct or delete their data, who answers the request and how quickly. A promise with a named contact and a deadline is worth more than a long policy with neither.",
        ],
      },
    ],
    fits: [
      "Gatsby collects roster details from the school, shift activity such as sign-ups and check-in times, the hours credited, and a phone number only if a student chooses to add one. It does not collect home addresses, precise location, payment details or Social Security numbers.",
      "There is no advertising, no analytics trackers, no selling data, and no showing one school's students to another. Phone numbers are readable only by the student and the server that sends texts, and teachers see only whether a student opted in. The school decides to use Gatsby and directs how it is used, and Antiwhisper runs it on the school's behalf, so requests to see, correct or delete data go to hello@antiwhisper.com and are answered within 30 days.",
    ],
    faq: [
      {
        q: "Does Gatsby use student data to train AI?",
        a: "No. Google user data is never used to train AI models, and a photo read by Paper In is sent once to be read and never saved by Gatsby, with the reading service asked not to keep it.",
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
        heading: "Review from the keyboard",
        body: [
          "Show one session at a time and let the teacher decide with a single key, because moving a mouse to a button for every student is what makes a week of check-ins feel like an evening of work. Keys that sit under one hand leave the other free for a coffee or a clipboard.",
        ],
      },
      {
        heading: "Flag the unusual ones ahead of time",
        body: [
          "Mark the sessions that deserve a second look, such as forgotten check-outs and poster scans, and make a clean session commit on one key while a flagged one asks for a credit choice first. The teacher then spends attention only where it is needed.",
        ],
      },
      {
        heading: "Approve whole shifts and keep an undo",
        body: [
          "Allow the rest of a shift to be approved in one action when everything on it looks right, and put an undo behind every decision, so speed does not come at the cost of mistakes that cannot be taken back.",
        ],
      },
      {
        heading: "Guard against misfires",
        body: [
          "A held key should not sweep through the queue, and a short pause after each new card should stop a double tap from deciding a card the teacher has not yet seen. Fast review is only useful if it is also safe.",
        ],
      },
    ],
    fits: [
      "Gatsby's review uses the W, A, S and D keys, with D for present, A for absent, and W and S to move between cards. Shift with D approves the rest of the shift at once, and Z undoes. A clean card commits on one key, while a flagged card opens the credit choice first.",
      "A held key does not sweep through the queue, and a short pause after each new card stops a double tap from deciding a card the teacher has not seen. Cmd-K opens a palette that finds any page, setting or action by name, so a teacher never has to remember where something lives.",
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
