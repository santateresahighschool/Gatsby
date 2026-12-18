import { SIGNUPS } from "./articles/signups";
import { HOURS } from "./articles/hours";
import { CHECKIN } from "./articles/checkin";
import type { Guide } from "./types";

// Every guide, in the order the index lists them. Slugs are permanent URLs.
export const GUIDES: Guide[] = [...SIGNUPS, ...HOURS, ...CHECKIN];

export const bySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);

export const GROUPS: { heading: string; guides: Guide[] }[] = [
  { heading: "Sign-ups", guides: SIGNUPS },
  { heading: "Service hours", guides: HOURS },
  { heading: "Check-in and running the day", guides: CHECKIN },
];
