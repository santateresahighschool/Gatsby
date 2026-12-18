// The front page's feature sections, in reading order (ADR 0051). Each has a vignette in vignettes.tsx or vignettes-more.tsx, a sentence on what it does and the walk-through a student body goes through.
export type Feature = { id: string; title: string; body: string; steps: string[] };

export const FEATURES: Feature[] = [
  {
    id: "signups",
    title: "Sign up in one tap.",
    body: "A shift shows its date, its place and how many spots are left, so a student can pick one that fits their week and take it with a single tap.",
    steps: [
      "An advisor or officer posts the shift with a time, a place and how many students it needs.",
      "Students see it on their phones and tap once to take a spot.",
      "When the shift is full the next tap joins a waitlist.",
      "If someone drops, the first student in line moves up on their own.",
    ],
  },
  {
    id: "texts",
    title: "Texts before every shift.",
    body: "Students who share a phone number get a short reminder the evening before, which is the difference between a sign-up and a person who actually shows up.",
    steps: [
      "A student signs up for a shift and adds a phone number once if they want reminders.",
      "The evening before, Gatsby texts the shift, the time and the place.",
      "The student comes, or drops the shift in time for someone else to take it.",
    ],
  },
  {
    id: "scanning",
    title: "Check in by scanning.",
    body: "The advisor puts a code on a laptop or projector that changes every few seconds, so students have to be in the room to scan it and nobody needs a clipboard.",
    steps: [
      "The advisor opens the shift in check-in mode on any screen in the room.",
      "Each student scans the code with their phone as they arrive and sees their name confirmed.",
      "The count on the screen goes up by one for every scan.",
      "Scanning again on the way out closes the session and the hours land on the student's record.",
    ],
  },
  {
    id: "review",
    title: "Review the odd ones, confirm the rest.",
    body: "A clean scan in and out arrives already marked present, so the advisor confirms the whole shift at once and only the odd sessions need a decision.",
    steps: [
      "A clean scan in and out arrives marked present, and each event credits either fixed hours or the minutes the student was actually there.",
      "A forgotten check-out or a code lifted from a poster waits as a card for the advisor.",
      "The advisor confirms the clean ones together, marks each card present or absent with one key, and can undo any decision.",
    ],
  },
  {
    id: "portal",
    title: "Students see their own hours.",
    body: "Each student has a page on their phone with their total, the goal and every session behind the number, so nobody has to ask the advisor how they are doing.",
    steps: [
      "A student signs in with their school Google account.",
      "Their hours and progress toward the goal come first.",
      "Tapping the total lists every session that built it.",
      "Hours earned somewhere else can be sent as a request that the advisor approves or turns down.",
    ],
  },
  {
    id: "grades",
    title: "Grades go to Canvas.",
    body: "Gatsby turns each student's hours into points and writes them into the ASB course in Canvas, so the grade nobody wanted to type is already there.",
    steps: [
      "Hours add up over the term as students scan in and out.",
      "Gatsby sets the target from the middle of the class and gives each student points out of twenty.",
      "The advisor sees a preview of every score and confirms it before anything is sent.",
      "Each student's points arrive as a grade in the Canvas course.",
    ],
  },
  {
    id: "staff",
    title: "Staff duties and stipends.",
    body: "Teachers and staff who run a booth or supervise a night take duties the way students take shifts, and their stipend hours go into the same record.",
    steps: [
      "The advisor posts a duty on any shift that needs an adult.",
      "A staff member takes it from their own duties page.",
      "Dropping a duty close to the date asks for a reason and tells the admins.",
      "Stipends are granted in one batch, and the whole batch can be undone.",
    ],
  },
  {
    id: "free",
    title: "Free for students, forever.",
    body: "A student never pays for anything in Gatsby, and their information is never sold, shown to other schools or used for ads.",
    steps: ["A student signs in with their school account and never sees a price.", "What they do in Gatsby stays inside their own school."],
  },
];
