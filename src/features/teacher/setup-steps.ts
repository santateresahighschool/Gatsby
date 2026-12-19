// What the checklist reads from the database that the console store does not hold.
export type Setup = { staff: number; waiting: number; studentsIn: number; canvas: boolean; studentToken?: string; staffToken?: string };

// Every step's done state is a count of real rows: students and shifts from the console store, staff from the page's read.
export function setupDone(setup: Setup, students: number, shifts: number) {
  return { students: students > 0, share: setup.studentsIn > 0, canvas: setup.canvas, staff: setup.staff > 1, shift: shifts > 0 };
}

// Three steps get a school running; Canvas and staff are optional, live in Settings and never keep the list on Today.
export const REQUIRED = ["students", "shift", "share"] as const;

export function setupProgress(done: ReturnType<typeof setupDone>) {
  const left = REQUIRED.filter((k) => !done[k]);
  return { done: REQUIRED.length - left.length, total: REQUIRED.length, now: left[0], finished: left.length === 0 };
}

// The list stays while some of the roster has joined and the rest has not, so the share buttons are there for the second wave.
export const stillArriving = (setup: Setup, students: number) => setup.studentsIn > 0 && setup.studentsIn < students;

// Today's prompt for finished sessions waiting on a verdict, the same count as the Review badge.
export const reviewLine = (n: number) => (n === 1 ? "1 hour request to review." : `${n} hour requests to review.`);
