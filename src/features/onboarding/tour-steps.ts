// The first-run tour: one line per console section, anchored to the nav element that opens it. Desktop anchors to the rail
// row; on a phone the same step anchors to the tab bar link, or to More for the two sections that live behind it.
export type TourStep = {
  id: string;
  href: string;
  line: string;
  phoneLine?: string; // only for sections behind More, where the tab bar has no link of their own
};

export const TOUR_STEPS: TourStep[] = [
  { id: "today", href: "/teacher", line: "Today is home: the shifts happening now and anything that needs you." },
  { id: "signups", href: "/teacher/signups", line: "Signups lists everyone on every shift and who showed up." },
  { id: "review", href: "/teacher/review", line: "Review holds check-ins that need a decision; approve or fix them here." },
  { id: "calendar", href: "/teacher/calendar", line: "Calendar is where you make shifts, one at a time or a whole week." },
  {
    id: "students",
    href: "/teacher/students",
    line: "Students is your roster, each person's hours, and where you fix them.",
    phoneLine: "Tap More for Students: your roster, each person's hours, and where you fix them.",
  },
  {
    id: "settings",
    href: "/teacher/settings",
    line: "Settings has invite links, school details and every switch. Replay this tour from here.",
    phoneLine: "Settings is under More too: invite links, school details and every switch. Replay this tour from there.",
  },
];

export const tourKey = (personId: string) => `gatsby.tour.${personId}`;
export const TOUR_PREFIX = "gatsby.tour.";

// Rail rows on desktop; the tab bar link, or its More button, on a phone. The first one that is visible wins.
export const selectorFor = (s: TourStep) =>
  s.phoneLine
    ? `aside a[href="${s.href}"], nav[aria-label="Sections"] button[aria-label="More"]`
    : `aside a[href="${s.href}"], nav[aria-label="Sections"] a[href="${s.href}"]`;
