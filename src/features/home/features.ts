// The front page's feature sections, in reading order (ADR 0051). Each has a vignette in vignettes.tsx or vignettes-more.tsx and a sentence or two on what it does.
export type Feature = { id: string; title: string; body: string };

export const FEATURES: Feature[] = [
  {
    id: "signups",
    title: "Sign up in one tap.",
    body: "Students see each shift's date, place and spots left, and take one with a single tap.",
  },
  {
    id: "texts",
    title: "Texts before every shift.",
    body: "A short text the evening before turns a sign-up into a person who shows up.",
  },
  {
    id: "scanning",
    title: "Check in by scanning.",
    body: "A code on the projector changes every few seconds, so students have to be in the room to scan it.",
  },
  {
    id: "review",
    title: "Review the odd ones, confirm the rest.",
    body: "Clean scans arrive marked present, so you confirm the whole shift at once and decide only the odd ones.",
  },
  {
    id: "portal",
    title: "Students see their own hours.",
    body: "Each student sees their total, their goal and every session behind it, so nobody has to ask the advisor.",
  },
  {
    id: "grades",
    title: "Grades go to",
    body: "Hours become points, and once you confirm the preview they land in your ASB course.",
  },
  {
    id: "staff",
    title: "Staff duties and stipends.",
    body: "Staff take duties the way students take shifts, and their stipend hours go into the same record.",
  },
  {
    id: "free",
    title: "Free for students, forever.",
    body: "A student never pays, and their information is never sold, shown to other schools or used for ads.",
  },
];
