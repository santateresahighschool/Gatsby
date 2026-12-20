// The first-run tour: six do-the-task steps, each anchored to the real control that does the task. Setup comes first (shift,
// students, invite links) and Review last, since a new school has no check-ins to decide yet. A step is finished by
// doing it (opening a section, pressing a key, opening the shift form), never only by pressing Next, and Next stays on the
// card as the way to skip one step. Desktop anchors to the rail row; a phone anchors to the tab bar link, or to More for
// the two sections behind it.
export type TourDone =
  | { route: string } // finished when the console is on this path
  | { key: string[] } // finished when one of these keys is pressed with nothing open
  | { create: true } // finished when the new-shift form opens
  | { next: true }; // nothing to do: read it, then Next

export type TourStep = {
  id: string;
  line: string;
  phoneLine?: string; // wording when the control is different on a phone
  href?: string; // the section link this step points at
  target?: string; // the control this step points at when it is not a section link
  behindMore?: boolean; // on a phone the link is inside the More sheet
  page?: string; // the page this step lives on; Resume goes back to it
  clip?: string; // the corner video that teaches this step (clips.ts)
  emptyLine?: string; // wording when Review has no cards yet, so a new school is never told to swipe one that is not there
  allow?: string; // a pointer press inside this selector is part of the task, not a stray click
  done: TourDone;
};

const CALENDAR: TourStep = {
  id: "calendar",
  clip: "calendar",
  href: "/teacher/calendar",
  line: "Shifts live on the calendar. Press G then C, or click it.",
  phoneLine: "Shifts live on the calendar. Tap it.",
  done: { route: "/teacher/calendar" },
};

const SHIFT: TourStep = {
  id: "shift",
  clip: "first-shift",
  target: '[data-tour="new-shift"]',
  allow: "button",
  line: "Make a shift: press C, or click New shift.",
  phoneLine: "Make a shift: tap New shift.",
  done: { create: true },
};

export const TOUR_STEPS: TourStep[] = [
  CALENDAR,
  SHIFT,
  {
    id: "students",
    clip: "add-students",
    href: "/teacher/students",
    behindMore: true,
    line: "People is your roster and every person's hours. Press G then U, or click it.",
    phoneLine: "People is your roster and every person's hours. Tap More, then People.",
    done: { route: "/teacher/students" },
  },
  {
    id: "settings",
    href: "/teacher/settings",
    behindMore: true,
    line: "Settings holds the invite links and every switch, and replays this tour. Press G then comma, or click it.",
    phoneLine: "Settings holds the invite links and every switch, and replays this tour. Tap More, then Settings.",
    done: { route: "/teacher/settings" },
  },
  {
    id: "review",
    clip: "review-deck",
    href: "/teacher/review",
    line: "Check-ins that need a decision wait in Review. Press G then R, or click it.",
    phoneLine: "Check-ins that need a decision wait in Review. Tap it.",
    done: { route: "/teacher/review" },
  },
  {
    id: "decide",
    clip: "review-deck",
    page: "/teacher/review",
    allow: "main",
    line: "Approve a card with D, or fix it with A. Nothing counts until you confirm.",
    phoneLine: "Swipe a card right to approve it or left to fix it. Nothing counts until you confirm.",
    emptyLine: "Once students check in, each shift lands here as a card. You approve it, or fix it, before it counts.",
    done: { key: ["d", "a"] },
  },
];

// The walk for a school with nothing in it: nothing waits in Review yet, so it follows the Set up list instead (students, a
// shift, the share link) and ends on Today, where that list is.
export const FRESH_STEPS: TourStep[] = [
  {
    id: "roster",
    page: "/teacher",
    target: 'section[aria-label="Set up"] button',
    line: "Start with your students: press Import roster. No list? Skip this step, students who open your link join themselves.",
    phoneLine: "Start with your students: tap Import roster. No list? Skip this step, students who open your link join themselves.",
    done: { route: "/teacher/students/import" },
  },
  CALENDAR,
  SHIFT,
  {
    id: "share",
    href: "/teacher",
    line: "Last, share your link. Go back to Today (press G then T) and use Copy link or QR code under Set up.",
    phoneLine: "Last, share your link. Tap Today, then Copy link or QR code under Set up.",
    done: { route: "/teacher" },
  },
];

// First sign-in is tracked per device type: finishing the tour on a laptop still offers it on the phone.
// The card's sentence: the empty-Review wording when there is nothing to decide, else the phone or desktop line.
export function lineFor(s: TourStep, opts: { phone: boolean; empty: boolean }) {
  if (opts.empty && s.emptyLine) return s.emptyLine;
  return opts.phone && s.phoneLine ? s.phoneLine : s.line;
}

export const PHONE_MAX = 899;
export const deviceOf = (width: number) => (width <= PHONE_MAX ? "phone" : "desktop");
export const tourKey = (personId: string, device: string) => `gatsby.tour.${personId}.${device}`;
export const stepKey = (personId: string) => `gatsby.tour.at.${personId}`;
// The saved place is the step number, with an f in front for the walk of an empty school, so a reload keeps its list.
export const savedStep = (n: number, fresh: boolean) => `${fresh ? "f" : ""}${n}`;
export const readSaved = (saved: string | null) => {
  const m = /^(f?)(\d+)$/.exec(saved ?? "");
  return m ? { fresh: m[1] === "f", n: Number(m[2]) } : null;
};
// A school with no shift and no student gets the walk that follows the setup list.
export const isFresh = (shifts: number, students: number) => shifts === 0 && students === 0;
export const stepsFor = (fresh: boolean) => (fresh ? FRESH_STEPS : TOUR_STEPS);
export const TOUR_PREFIX = "gatsby.tour.";
export const TOUR_START = "start";

// Where the spotlight goes, best first: the section link inside an open More sheet, the rail row, the tab bar link, then
// More itself for the sections that only live behind it.
export function targetsFor(s: TourStep): string[] {
  if (!s.href) return s.target ? [s.target] : [];
  const list = [`[role="dialog"] a[href="${s.href}"]`, `aside a[href="${s.href}"]`, `nav[aria-label="Sections"] a[href="${s.href}"]`];
  if (s.behindMore) list.push(`nav[aria-label="Sections"] button[aria-label="More"]`);
  return list;
}

// A press is a stray click when it lands outside the card, the pill, the spotlighted control and the step's own task area.
export function isStray(hit: { inTour: boolean; onTarget: boolean; onTask: boolean }) {
  return !hit.inTour && !hit.onTarget && !hit.onTask;
}

// First sign-in starts the tour by itself only for a school with nothing in it yet; the URL can always ask for it.
export function shouldStart(opts: { asked: string | null; done: boolean; path: string; shifts: number; students: number }) {
  if (opts.asked === TOUR_START) return true;
  if (opts.done) return false;
  if (opts.asked === "1") return true;
  return opts.path === "/teacher" && opts.shifts === 0 && opts.students === 0;
}

// A sheet or page slides in by CSS, which no DOM observer sees, so after each change the ring is measured every frame until
// the motion has had time to finish.
export const SETTLE_MS = 600;
export const settling = (now: number, lastChange: number) => now - lastChange < SETTLE_MS;

type Rect = { top: number; left: number; width: number; height: number };
export const sameBox = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

// A section step is done on the section's own page and on the pages inside it, such as the roster import a checklist button opens.
// Today is the console's root, so every page is inside it; it counts only when the console is on Today itself.
export const routeMet = (pathname: string, route: string) => pathname === route || (route !== "/teacher" && pathname.startsWith(route + "/"));
