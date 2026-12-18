import type { Event, HoursEntry, HoursRequest, Shift, Signup, Student } from "./types";

export const SCHOOL = { name: "Santa Teresa ASB", term: "Spring 2027", hoursGoal: 25 };

export const VIEWER_ID = "st-jordan";

export const students: Student[] = [
  { id: "st-maya", name: "Maya Rodriguez", grade: 11 },
  { id: "st-daniel", name: "Daniel Okafor", grade: 11 },
  { id: "st-priya", name: "Priya Shah", grade: 12 },
  { id: "st-sam", name: "Sam Whitfield", grade: 11 },
  { id: "st-ines", name: "Ines Barros", grade: 11 },
  { id: "st-theo", name: "Theo Park", grade: 11 },
  { id: "st-nora", name: "Nora Castellanos", grade: 11 },
  { id: "st-eli", name: "Eli Brandt", grade: 11 },
  { id: "st-jordan", name: "Jordan Lee", grade: 11 },
  { id: "st-leo", name: "Leo Tran", grade: 10 },
  { id: "st-ava", name: "Ava Kim", grade: 9 },
  { id: "st-noah", name: "Noah Patel", grade: 12 },
  { id: "st-sofia", name: "Sofia Lopez", grade: 10 },
  { id: "st-ethan", name: "Ethan Nguyen", grade: 11 },
  { id: "st-zara", name: "Zara Ahmed", grade: 12 },
  { id: "st-owen", name: "Owen Fischer", grade: 9 },
  { id: "st-lucia", name: "Lucia Moreno", grade: 10 },
  { id: "st-kai", name: "Kai Nakamura", grade: 12 },
];

export const events: Event[] = [
  { id: "ev-help", title: "After-school help", creditRule: "actual", dropIn: true },
  { id: "ev-toys", title: "Toy drive sorting", creditRule: "actual", dropIn: false },
  { id: "ev-rally", title: "Winter rally setup", creditRule: "fixed", dropIn: false },
  { id: "ev-food", title: "Holiday food bank", creditRule: "fixed", dropIn: false },
  { id: "ev-cans", title: "Canned food count", creditRule: "fixed", dropIn: false },
  { id: "ev-fair", title: "Club fair setup", creditRule: "actual", dropIn: false },
];

const help = (id: string, date: string, extra: Partial<Shift> = {}): Shift => ({
  id, eventId: "ev-help", title: "After-school help", date, start: "15:00", end: "16:30",
  capacity: 12, location: "Room 204", creditRule: "actual", qr: true, ...extra,
});

export const shifts: Shift[] = [
  { id: "sh-cans", eventId: "ev-cans", title: "Canned food count", date: "2026-12-12", start: "09:00", end: "12:00", capacity: 10, location: "Cafeteria", creditRule: "fixed", qr: false },
  help("sh-help-1214", "2026-12-14"),
  help("sh-help-1215", "2026-12-15"),
  help("sh-help-1217", "2026-12-17"),
  { id: "sh-toys", eventId: "ev-toys", title: "Toy drive sorting", date: "2026-12-18", start: "12:30", end: "13:15", capacity: 12, location: "Gym lobby", creditRule: "actual", qr: true },
  help("sh-help-1218", "2026-12-18"),
  { id: "sh-posters", eventId: "ev-rally", title: "Rally poster night", date: "2026-12-18", start: "16:45", end: "18:00", capacity: 8, location: "Library", creditRule: "fixed", qr: true },
  { id: "sh-food", eventId: "ev-food", title: "Holiday food bank", date: "2026-12-19", start: "09:00", end: "12:00", capacity: 20, location: "Off campus", creditRule: "fixed", qr: true },
  { id: "sh-rally", eventId: "ev-rally", title: "Winter rally setup", date: "2027-01-04", start: "06:45", end: "08:00", capacity: 8, location: "Main gym", creditRule: "fixed", qr: true },
  help("sh-help-0105", "2027-01-05"),
  help("sh-help-0107", "2027-01-07"),
  { id: "sh-fair", eventId: "ev-fair", title: "Club fair setup", date: "2027-01-08", start: "12:30", end: "13:15", capacity: 10, location: "Quad", creditRule: "actual", qr: true },
];

type S = Omit<Signup, "id">;
const confirmed = (shiftId: string, studentId: string, rest: Partial<S> = {}): S => ({
  shiftId, studentId, slot: "confirmed", attendance: "signed_up", ...rest,
});
const waitlisted = (shiftId: string, studentId: string, waitlistPosition: number): S => ({
  shiftId, studentId, slot: "waitlist", waitlistPosition, attendance: "signed_up",
});
const done = (shiftId: string, studentId: string, checkedIn: string, checkedOut: string, credit: number, attendance: S["attendance"] = "present"): S =>
  confirmed(shiftId, studentId, { attendance, checkedIn, checkedOut, credit });
const awaiting = (shiftId: string, studentId: string, checkedIn: string, checkedOut: string, credit: number): S =>
  done(shiftId, studentId, checkedIn, checkedOut, credit, "review");

const rows: S[] = [
  // Live now: Fri Dec 18 after-school help
  confirmed("sh-help-1218", "st-jordan"),
  confirmed("sh-help-1218", "st-leo", { attendance: "here", checkedIn: "15:02" }),
  confirmed("sh-help-1218", "st-ava", { attendance: "here", checkedIn: "15:04" }),
  confirmed("sh-help-1218", "st-maya", { attendance: "here", checkedIn: "15:00" }),
  confirmed("sh-help-1218", "st-daniel", { attendance: "here", checkedIn: "15:01" }),
  confirmed("sh-help-1218", "st-ines", { attendance: "here", checkedIn: "14:58" }),
  confirmed("sh-help-1218", "st-theo", { attendance: "here", checkedIn: "15:00" }),
  confirmed("sh-help-1218", "st-sofia", { attendance: "here", checkedIn: "15:02" }),
  confirmed("sh-help-1218", "st-noah"),
  confirmed("sh-help-1218", "st-kai"),
  confirmed("sh-help-1218", "st-zara"),
  confirmed("sh-help-1218", "st-owen"),
  waitlisted("sh-help-1218", "st-ethan", 1),
  ...["st-sam", "st-nora", "st-eli", "st-theo", "st-ines"].map((id) => confirmed("sh-posters", id)),
  // Toy drive earlier today, waiting for review
  awaiting("sh-toys", "st-maya", "12:30", "13:14", 0.75),
  awaiting("sh-toys", "st-sam", "12:31", "13:15", 0.75),
  { ...awaiting("sh-toys", "st-nora", "12:36", "13:12", 0.6), flag: "auto_closed" },
  awaiting("sh-toys", "st-eli", "12:30", "13:15", 0.75),
  { ...awaiting("sh-toys", "st-lucia", "12:33", "13:15", 0.7), flag: "poster" },
  confirmed("sh-toys", "st-owen", { attendance: "missing_checkout", checkedIn: "12:32" }),
  // Thu Dec 17 help, waiting for review
  awaiting("sh-help-1217", "st-jordan", "15:03", "16:31", 1.5),
  awaiting("sh-help-1217", "st-leo", "15:00", "16:30", 1.5),
  awaiting("sh-help-1217", "st-priya", "15:05", "16:29", 1.4),
  { ...awaiting("sh-help-1217", "st-ava", "15:02", "16:00", 1), flag: "auto_closed" },
  confirmed("sh-help-1217", "st-noah", { attendance: "missing_checkout", checkedIn: "15:04" }),
  confirmed("sh-help-1217", "st-sofia"),
  // Earlier shifts, settled
  done("sh-help-1215", "st-jordan", "15:04", "16:31", 1.5),
  done("sh-help-1215", "st-maya", "15:01", "16:30", 1.5),
  done("sh-help-1215", "st-daniel", "15:06", "16:29", 1.4),
  done("sh-help-1215", "st-priya", "15:00", "16:30", 1.5),
  confirmed("sh-help-1215", "st-eli", { attendance: "absent" }),
  confirmed("sh-help-1214", "st-jordan", { attendance: "absent" }),
  done("sh-help-1214", "st-maya", "15:01", "16:30", 1.5),
  done("sh-help-1214", "st-daniel", "15:06", "16:29", 1.4),
  done("sh-help-1214", "st-priya", "15:00", "16:30", 1.5),
  done("sh-cans", "st-jordan", "09:00", "12:00", 3),
  done("sh-cans", "st-maya", "09:00", "12:00", 3),
  // Upcoming
  confirmed("sh-food", "st-maya"),
  confirmed("sh-food", "st-leo"),
  confirmed("sh-food", "st-priya"),
  ...["st-daniel", "st-sam", "st-ines", "st-theo", "st-nora", "st-eli", "st-ava"].map((id) => confirmed("sh-food", id)),
  ...["st-maya", "st-daniel", "st-priya", "st-sam", "st-ines", "st-theo", "st-nora", "st-eli"].map((id) => confirmed("sh-rally", id)),
  waitlisted("sh-rally", "st-jordan", 1),
  waitlisted("sh-rally", "st-leo", 2),
  confirmed("sh-fair", "st-jordan"),
  confirmed("sh-fair", "st-sofia"),
  confirmed("sh-help-0105", "st-noah"),
  confirmed("sh-help-0105", "st-ava"),
  confirmed("sh-help-0107", "st-maya"),
];

export const signups: Signup[] = rows.map((r, i) => ({ id: `su-${i + 1}`, ...r }));

const entry = (studentId: string, n: number, date: string, label: string, hours: number, reason?: string): HoursEntry => ({
  id: `h-${studentId}-${n}`, studentId, date, label, hours, reason,
});

export const hoursEntries: HoursEntry[] = [
  entry("st-jordan", 1, "2026-12-17", "After-school help", 1.5),
  entry("st-jordan", 2, "2026-12-15", "After-school help", 1.5),
  entry("st-jordan", 3, "2026-12-12", "Canned food count", 3),
  entry("st-jordan", 4, "2026-12-03", "Winter dance setup", 4, "Entered by teacher, paper sheet"),
  entry("st-jordan", 5, "2026-10-23", "Homecoming", 6),
  entry("st-jordan", 6, "2026-09-30", "Back to school night", 4.5),
  entry("st-jordan", 7, "2026-09-11", "Spirit week", 4),
  entry("st-maya", 1, "2026-12-15", "After-school help", 1.5),
  entry("st-maya", 2, "2026-11-20", "Imported hours", 27.5, "Total before Gatsby"),
  entry("st-daniel", 1, "2026-11-20", "Imported hours", 24, "Total before Gatsby"),
  entry("st-priya", 1, "2026-11-20", "Imported hours", 19, "Total before Gatsby"),
  entry("st-sam", 1, "2026-11-20", "Imported hours", 17, "Total before Gatsby"),
  entry("st-ines", 1, "2026-11-20", "Imported hours", 16, "Total before Gatsby"),
  entry("st-theo", 1, "2026-11-20", "Imported hours", 15, "Total before Gatsby"),
  entry("st-nora", 1, "2026-11-20", "Imported hours", 14.5, "Total before Gatsby"),
  entry("st-eli", 1, "2026-11-20", "Imported hours", 13, "Total before Gatsby"),
  entry("st-leo", 1, "2026-11-20", "Imported hours", 13.5, "Total before Gatsby"),
  entry("st-ava", 1, "2026-11-20", "Imported hours", 7, "Total before Gatsby"),
  entry("st-noah", 1, "2026-11-20", "Imported hours", 11, "Total before Gatsby"),
  entry("st-sofia", 1, "2026-11-20", "Imported hours", 9, "Total before Gatsby"),
  entry("st-ethan", 1, "2026-11-20", "Imported hours", 5, "Total before Gatsby"),
  entry("st-zara", 1, "2026-11-20", "Imported hours", 18, "Total before Gatsby"),
  entry("st-owen", 1, "2026-11-20", "Imported hours", 3.5, "Total before Gatsby"),
  entry("st-lucia", 1, "2026-11-20", "Imported hours", 11, "Total before Gatsby"),
  entry("st-kai", 1, "2026-11-20", "Imported hours", 20, "Total before Gatsby"),
  { ...entry("st-ava", 2, "2026-12-01", "Library tutoring", 2), voidedReason: "Logged twice" },
];

export const hoursRequests: HoursRequest[] = [
  { id: "rq-1", studentId: "st-jordan", label: "Library tutoring", hours: 2, status: "pending" },
];
