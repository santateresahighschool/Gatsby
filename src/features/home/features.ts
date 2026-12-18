// The front page's capability sections, in order. A shot is a picture from public/home, rendered by scripts/home-shot.mjs.
export type Feature = { id: string; title: string; body: string; shot?: { src: string; width: number; height: number; alt: string } };

export const FEATURES: Feature[] = [
  {
    id: "signups",
    title: "Sign-ups and waitlists",
    body: "People pick a shift from their phone in a couple of taps, and when a shift is full the waitlist hands an opened spot to the next person in line.",
  },
  {
    id: "kiosk",
    title: "Check in at the door",
    body: "Any tablet or laptop at the door shows a rotating QR code, and people scan in and out with their own phone camera instead of a clipboard.",
    shot: { src: "/home/kiosk.png", width: 1200, height: 1400, alt: "Kiosk screen with a check-in QR code" },
  },
  {
    id: "review",
    title: "Hours review",
    body: "Every check-in lands in one queue where you mark people present or absent from the keyboard, and no hour counts until you do.",
    shot: { src: "/home/review.png", width: 1000, height: 700, alt: "Review card with hours to credit" },
  },
  {
    id: "grades",
    title: "Grades",
    body: "Confirmed hours turn into a grade that works with Canvas and the tools your school already uses.",
    shot: { src: "/home/students.png", width: 1550, height: 960, alt: "Students ranked by confirmed hours" },
  },
  {
    id: "scheduling",
    title: "Scheduling",
    body: "Build a shift once, repeat it every week, and see the whole month on one calendar.",
    shot: { src: "/home/calendar.png", width: 1168, height: 1400, alt: "Week calendar of shifts" },
  },
  {
    id: "texts",
    title: "Texts and reminders",
    body: "A text goes out before each shift, and replying is all it takes to cancel.",
  },
  {
    id: "staff",
    title: "Staff duties and pay",
    body: "Staff sign up for the events they supervise, and their hours add up for stipends without a second spreadsheet.",
  },
  {
    id: "privacy",
    title: "Student privacy",
    body: "Students are free forever, and their data is never sold, never shown to another school and never used for ads.",
  },
];
