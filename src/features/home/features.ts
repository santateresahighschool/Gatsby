// The front page's feature copy, in order. Cards carry a built vignette (vignettes.tsx); the rest are one line each.
export type Feature = { id: string; title: string; body: string };

export const CARDS: Feature[] = [
  { id: "signups", title: "Sign-ups.", body: "A shift fills from phones in two taps, and the waitlist hands an opened spot to whoever is next." },
  { id: "door", title: "Check in at the door.", body: "A laptop at the door shows a rotating code that people scan with their own camera." },
  { id: "review", title: "Review.", body: "Every check-in waits in one queue, and no hour counts until you mark it present." },
  { id: "hours", title: "Hours.", body: "Each student sees their total climb toward the goal, traced to the shift that earned it." },
  { id: "grades", title: "Grades.", body: "Confirmed hours become points on a curve, and you send them to Canvas when you say so." },
  { id: "scheduling", title: "Scheduling.", body: "Build a shift once and it repeats down the whole month." },
];

export const MORE: Feature[] = [
  { id: "texts", title: "Texts.", body: "A reminder goes out before each shift, and replying C cancels." },
  { id: "staff", title: "Staff duties.", body: "Staff sign up for the events they supervise, and their hours add up for stipends." },
  { id: "privacy", title: "Student privacy.", body: "Students are free forever, and their data is never sold or used for ads." },
];
