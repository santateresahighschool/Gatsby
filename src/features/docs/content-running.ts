import type { Doc } from "./types";

export const RUNNING: Doc[] = [
  {
    slug: "shifts-and-signups",
    group: "Run the program",
    title: "Create shifts and sign-ups",
    description: "Make a shift, set its capacity and let students sign up, drop and join the waitlist.",
    sections: [
      {
        heading: "Create a shift",
        body: [
          "Press C anywhere in the console, choose New shift from Command K, or use the Calendar. The dialog asks for a title, the date, start and end time, capacity and a location. Start and end default to 3:00 to 4:30 and capacity to 12, so a typical shift is a title and a date.",
          "Credit decides how hours are counted. Actual counts the minutes a student was present, never more than the shift. Fixed gives everyone the length of the shift as their hours, so 3:00 to 4:30 is 1.5. Switch on Create another to make several in a row. After you create a shift, Undo removes it as long as nobody has signed up.",
        ],
      },
      {
        heading: "Repeat a shift",
        body: [
          "When Repeating shifts is on in Settings, the Series field offers Weekly, which makes four weekly shifts, and Every Tue and Thu, which makes up to six within the next four weeks. For anything longer, make another series when the first runs out.",
        ],
      },
      {
        heading: "Capacity and the waitlist",
        body: [
          "When a shift is full, students see Join waitlist and their place in line, or just Full if you turned the Waitlist feature off. When someone drops, the first person in line gets the spot. The Waitlist cutoff setting stops promotion texts from going out too close to the start.",
        ],
      },
      {
        heading: "What students can do",
        body: [
          "A student sees the shift on their Shifts tab with Sign up on it. Once in, the button becomes Drop, or Leave waitlist for someone in line. Signups close when the shift starts unless you set Signups close in Settings to some minutes earlier, and a drop is allowed until the shift starts after which they are told to talk to their teacher.",
          "Gatsby refuses a signup that overlaps another shift, a shift meant for a different grade and a staff-only shift, and it says why in place. See [For students](/docs/for-students) for their side.",
        ],
      },
    ],
  },
  {
    slug: "calendar",
    group: "Run the program",
    title: "The calendar",
    description: "See the week at a glance, make a shift by clicking a time and open any shift to see who signed up.",
    sections: [
      {
        heading: "Read the week",
        body: [
          "Open Calendar from the sidebar or press G then C. On a computer it is a week grid with the days across and the hours down, scrolled to an hour before now so today's work is in view. Each shift is a block at its time. Press E or the right arrow for next week, Q or the left arrow for last week, and Today to come back.",
          "On a phone the week reads as a list of days, with the same week arrows.",
        ],
      },
      {
        heading: "Make a shift from it",
        body: [
          "Click an empty spot on the grid, or press C, and the New shift dialog opens with that day and time filled in for an hour. See [Create shifts and sign-ups](/docs/shifts-and-signups) for the fields, credit and repeating.",
        ],
      },
      {
        heading: "Open a shift",
        body: [
          "Click a shift block to open it in Signups, filtered to that shift, where you see who signed up, who checked in and who is on the waitlist.",
        ],
      },
    ],
  },
  {
    slug: "kiosk-check-in",
    group: "Run the program",
    title: "Kiosk check-in",
    description: "Put a rotating QR code on a screen so students check themselves in and out with a phone.",
    sections: [
      {
        heading: "Open the kiosk",
        body: [
          "Choose Kiosk in the console, or press Command K and choose Open kiosk. It opens the shift happening now, or asks you to pick one. The first time, you set a kiosk PIN of 4 to 6 digits. The PIN is asked for the menu actions that could disrupt check-in, such as exiting, a new code and checking in by name.",
          "Put the screen on a laptop, tablet or TV at the door and use Full screen from the kiosk menu. The screen shows the shift name, how many people are checked in, a QR code and a thin bar with the time left, and the words Scan to check in or out. Before the window opens it says when check-in starts, and it opens 15 minutes early unless you changed Check-in opens in Settings.",
        ],
      },
      {
        heading: "What students do",
        body: [
          "They scan the code with the phone camera and sign in if they have to. Gatsby remembers the scan for ten minutes, so signing in first does not lose it. The code changes every 30 seconds and a code is good for 30 to 60, which is what stops a photo of the screen from being passed around. A second scan during the shift checks the student out. Students who are not signed up for the shift, or who are on the waitlist, are told to ask a teacher.",
        ],
      },
      {
        heading: "The kiosk menu",
        body: ["Tap the menu and enter the PIN. Five wrong tries lock it for five minutes."],
        steps: [
          "Check in by name for the student who forgot their phone. They type three or more letters and pick themselves from up to five matches. Only people signed up for the shift appear.",
          "New code now makes every code shown so far stop working, if you think one leaked.",
          "Full screen and Open in a new window.",
          "Exit kiosk to end check-in on that screen.",
        ],
      },
      {
        heading: "Forgotten check-outs",
        body: ["If a student never scans out, their session is closed and earns nothing until you decide it in the review queue. See [Hours and review](/docs/hours-and-review)."],
      },
    ],
  },
  {
    slug: "hours-and-review",
    group: "Run the program",
    title: "Hours and review",
    description: "Confirm who showed up, fix a total and see how students stand against the goal.",
    sections: [
      {
        heading: "How hours are earned",
        body: [
          "Every signup ends as present or absent, and present earns the hours the shift pays, by the shift's Credit, Actual or Fixed. The hours goal is 25 unless you change it in Settings. Hours are a ledger. An edit voids the old line and adds a new one with a reason, so nothing is silently rewritten.",
        ],
      },
      {
        heading: "The review queue",
        body: [
          "Review collects the signups that need your eyes, including sessions with a missing check-out. A desktop opens on List, one row per signup with who, when they checked in and out, and Present and Absent buttons. A phone opens on Deck, which shows one student at a time. A Grid is there for acting on many, and the List, Deck and Grid switch at the top remembers your pick on that device. When it is empty it says All caught up.",
          "In List a mark only stages: the row shows Present or Absent with an Undo, and Confirm at the bottom, which carries the number of rows, commits them all once none is left open. In the Deck press D or the right arrow for present, A or the left arrow for absent, W or the up arrow for more, and Z to undo. On a phone, swipe the card right for present or left for absent. In the Grid select rows and confirm them all at once. Every decision can be undone from the toast.",
          "If you trust clean check-ins, Skip clean check-ins in Settings marks them present without a card.",
        ],
      },
      {
        heading: "Adjust a total",
        body: [
          "Open a student and choose Edit hours. You can set a New total or Add or subtract, and a reason is required.",
        ],
      },
      {
        heading: "When a student asks",
        body: [
          "Students can send a request for hours from their Hours tab, and tap a result they think is wrong to report it. These arrive in the review queue. A rejected request shows the student why, with a Send again button. Turn Hour requests off in Settings if you do not want them.",
        ],
      },
    ],
  },
  {
    slug: "for-students",
    group: "For students",
    title: "For students",
    description: "Join your school, sign up for shifts, check in and ask for hours.",
    sections: [
      {
        heading: "Join",
        body: [
          "Open the link or scan the QR code your teacher shared. It names your school, so you know you are in the right place. Sign in with Continue with Google or Email me a code, which sends a six-digit code to your school email. There are no passwords. Then Gatsby asks a few quick things: your name if it does not know it yet, What grade are you in, Which period is your ASB class, and, if your school has groups, Are you in any of these, which you can leave empty. Tap Join and you are in.",
          "Signed in already but not on a school yet? Gatsby shows I'm a student or teacher, Join my school, and a box to Paste your invite link. Paste the link your teacher shared and you land on the same screens.",
          "If Gatsby says you are not on the roster, your school may not use your email address yet. Ask your teacher.",
        ],
      },
      {
        heading: "Sign up",
        body: [
          "The Shifts tab lists what is coming up with the soonest first. Tap a shift and choose Sign up. If it is full, Join waitlist keeps your place and you are moved in when someone drops. Tap Drop any time before it starts. Share and add to calendar are in the same sheet.",
        ],
      },
      {
        heading: "Check in and out",
        body: [
          "Point your phone camera at the kiosk code and sign in if asked. While you are on a shift, a round Scan button also appears in the tab bar. Scan again when you leave, and if you forget, Gatsby asks you when you left and your teacher reviews it.",
        ],
      },
      {
        heading: "Your hours",
        body: [
          "The Hours tab shows your total against the goal and every hour traced to the shift that earned it. If something is missing or wrong, use Request hours, or tap the line and report it. You will see when it is sent, and why if it is turned down. The Leaderboard shows how you compare, by roster or grade as your school chose, and can be switched off.",
        ],
      },
    ],
  },
  {
    slug: "home-screen",
    group: "For students",
    title: "Add Gatsby to your Home Screen",
    description: "Put your school's Gatsby on your phone's Home Screen, where it opens full screen like any other app.",
    sections: [
      {
        heading: "iPhone Safari",
        platform: "iphone-safari",
        body: ["On iOS 18 or earlier the Share button sits right in the bottom bar, so tap it and start at step 3."],
        steps: [
          "Open your school's Gatsby in Safari and tap the three dots beside the address bar.",
          "Tap Share.",
          "Scroll down the list and tap Add to Home Screen.",
          "Leave Open as Web App on and tap Add.",
          "Open Gatsby from your Home Screen and sign in once more with Email me a code.",
        ],
        art: ["safari-more", "safari-menu", "share-sheet", "add-switch", "home"],
      },
      {
        heading: "iPhone Chrome",
        platform: "iphone-chrome",
        body: ["Chrome can add to the Home Screen on iOS 16.4 and later, and on iOS 26 the icon opens as its own app just as it does from Safari."],
        steps: [
          "Open your school's Gatsby in Chrome and tap the Share button at the right end of the address bar.",
          "Scroll down the list and tap Add to Home Screen.",
          "Leave Open as Web App on if it is there, and tap Add.",
          "Open Gatsby from your Home Screen and sign in once more with Email me a code.",
        ],
        art: ["chrome-share", "share-sheet", "add-switch", "home"],
      },
      {
        heading: "Android Chrome",
        platform: "android",
        body: ["Chrome sometimes offers an Install banner at the bottom of the screen first, which does the same thing in one tap."],
        steps: [
          "Open your school's Gatsby in Chrome and tap the three dots at the top right.",
          "Tap Add to home screen, or Install app if Chrome names it that.",
          "Tap Install.",
          "Open Gatsby from your Home Screen and sign in once more with Email me a code.",
        ],
        art: ["android-menu", "android-row", "android-install", "home"],
      },
      {
        heading: "Sign in once more",
        body: [
          "The Home Screen app keeps its own sign-in, apart from your browser, so it asks you once when you first open it. Choose Email me a code and type the six-digit code from your school email into the app, because a sign-in link opened from your email finishes in the browser instead of the app. After that it remembers you.",
        ],
      },
      {
        heading: "If it does not work",
        body: [
          "If Add to Home Screen is missing, you are probably inside another app's browser, such as Instagram or Gmail, so open the page in Safari or Chrome itself. If the icon opens an ordinary browser tab, delete it and add it again with Open as Web App left on.",
        ],
      },
    ],
  },
  {
    slug: "settings",
    group: "Settings and trust",
    title: "Settings and API keys",
    description: "Every switch a school can change today, and what is not a setting yet.",
    sections: [
      {
        heading: "Where it lives",
        body: ["Open Settings in the console rail, or press G and then comma. Command K searches settings by what you want to do. Every setting starts at a value that suits a school that never opens this page."],
      },
      {
        heading: "What you can change",
        body: [
          "Features turn whole parts on or off, including the kiosk, the leaderboard (Roster, Grade or Off) and rank numbers, the Behind pace view, hour requests, the waitlist, repeating shifts, texts, staff signups and officers. Canvas sync is the one that starts off.",
          "Hours holds the goal (25), how early check-in opens (15 minutes), when signups close, and Skip clean check-ins. The Credit rule and Fixed hours rows are listed there too, but each new shift takes its credit from the Credit field in the New shift dialog. Texts holds the reminder time, the short notice window and the waitlist cutoff. Quiet hours are fixed at 8 AM to 9 PM and cannot be changed.",
          "Canvas holds the points an hours assignment is worth, and you connect a course from the Canvas row there or from the Set up checklist. School holds the name and time zone, and shows your staff and student email domains, which only Gatsby can change.",
        ],
      },
      {
        heading: "Keys and integrations",
        body: [
          "The only thing a school pastes in is its Canvas token. Texts, push reminders, sign-in and the paper scanner run on Gatsby's own accounts, so you never create a key to send a text or scan a sheet. That token is the one credential tied to your school, and it is covered in [Connect Canvas](/docs/connect-canvas).",
          "Coming: bringing your own AI key, such as a Claude API key, and a daily spending cap for AI features. There is no such setting yet, so there are no steps to follow, and this page will gain them the day it ships.",
        ],
      },
    ],
  },
  {
    slug: "security-and-privacy",
    group: "Settings and trust",
    title: "Security and privacy",
    description: "What Gatsby stores about students and staff, who can see it and how long it stays.",
    sections: [
      {
        heading: "What we keep",
        body: [
          "For a student, a name, school email, grade, signups, hours and the sessions that earned them. A phone number is kept only if the student opts in and confirms it with a code, and teachers see whether someone opted in, never the number itself.",
          "Gatsby does not collect Social Security numbers, home addresses, precise location, photos, health data or payment details, and nothing a student does is public. Google sign-in asks only to know who you are. There are no passwords to leak, because people sign in with Google or an emailed code.",
        ],
      },
      {
        heading: "Who sees what",
        body: [
          "A student sees their own signups and hours and, if the school keeps it on, the leaderboard. An admin sees the whole school. Other staff see only what an admin gave them, such as one group or one event, and changes to access are logged. The database enforces this itself, so a bug in a screen cannot show a student another school's data. Each school lives on its own address, and a page for one school never opens under another's.",
        ],
      },
      {
        heading: "How long it stays",
        body: [
          "Hours and signups stay while a student is enrolled, because they count toward grades. Some records go on a schedule: texts after 180 days, door scans after 90, paper scans after a year. Replying STOP to a text deletes the number. A person or a whole school can be deleted by asking, and a school gets a 30 day grace before its data goes.",
          "Most students are under 18, and the school consents on their behalf. To see, fix or delete someone's information, write to hello@ourgatsby.com from the address they signed in with and we answer within 30 days. The full text is in the [Privacy policy](/privacy) and the [Terms](/terms).",
        ],
      },
      {
        heading: "How it is protected",
        body: [
          "Traffic is encrypted, stored data is encrypted at rest, sign-in is rate limited and checked for bots, and the kiosk code cannot be reused from a photo. Gatsby never sells data or shows ads.",
        ],
      },
    ],
  },
];
