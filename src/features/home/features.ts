// The front page's feature captions, in order (ADR 0046). Cards carry a built vignette (vignettes.tsx); the rest are one line each.
export type Feature = { id: string; title: string };

export const CARDS: Feature[] = [
  { id: "signups", title: "Sign up in one tap." },
  { id: "door", title: "Scan in at the door." },
  { id: "review", title: "Every hour reviewed." },
  { id: "hours", title: "Hours students can see." },
  { id: "grades", title: "Grades sent to Canvas." },
  { id: "scheduling", title: "Shifts that repeat." },
];

export const MORE: Feature[] = [
  { id: "texts", title: "Texts before every shift." },
  { id: "staff", title: "Staff duties and stipends." },
  { id: "privacy", title: "Free for students, forever." },
];
