// Made-up data for the front page's live console demo (console-demo.tsx). No real student is in here.
import type { Attendance, ShiftWithCounts, SignupRow, StudentWithHours } from "@/db/types";
import { addDays, nowIn } from "@/lib/time";

// Made-up data has no school row, so the picture runs on the machine's own clock.
export const fixtureTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

const NAMES = [
  "Ava Moreno",
  "Ethan Tran",
  "Maya Patel",
  "Leo Castillo",
  "Chloe Kim",
  "Noah Bui",
  "Sofia Reyes",
  "Isaac Lam",
  "Zoe Alvarez",
  "Ryan Do",
  "Emma Ortiz",
  "Kai Nakamura",
];

export const students: StudentWithHours[] = NAMES.map((name, i) => ({
  id: `st-${i}`,
  name,
  grade: ([9, 10, 11, 12] as const)[i % 4],
  hours: [14, 11.5, 10, 9, 8.5, 7, 6, 5.5, 4, 3, 2.5, 1][i],
  rank: i + 1,
}));

const pad = (n: number) => String(n).padStart(2, "0");

function build(now: { date: string; time: string }) {
  const hour = Math.min(20, Math.max(2, Number(now.time.slice(0, 2))));
  const today = now.date;
  const plan = [
    { title: "Basketball concessions", location: "Gym lobby", date: today, start: `${pad(hour - 1)}:00`, end: `${pad(hour + 1)}:30`, capacity: 6 },
    { title: "Spirit week setup", location: "Quad", date: today, start: `${pad(hour + 2)}:00`, end: `${pad(hour + 3)}:30`, capacity: 8 },
    { title: "Library tutoring", location: "Library", date: addDays(today, 1), start: "15:00", end: "16:30", capacity: 4 },
    { title: "Back-to-school night", location: "Main office", date: addDays(today, -1), start: "17:30", end: "20:00", capacity: 6 },
    { title: "Blood drive check-in", location: "Small gym", date: addDays(today, 2), start: "08:00", end: "11:00", capacity: 5 },
    { title: "Football ticket booth", location: "Stadium gate", date: addDays(today, 3), start: "18:00", end: "21:00", capacity: 4 },
    { title: "Campus cleanup", location: "Front lawn", date: addDays(today, 4), start: "12:30", end: "13:15", capacity: 10 },
  ];
  const marks: [number, Attendance, "confirmed" | "waitlist"][][] = [
    [
      [0, "here", "confirmed"],
      [1, "here", "confirmed"],
      [2, "here", "confirmed"],
      [3, "signed_up", "confirmed"],
      [4, "here", "confirmed"],
      [5, "signed_up", "confirmed"],
      [6, "signed_up", "waitlist"],
    ],
    [
      [7, "signed_up", "confirmed"],
      [8, "signed_up", "confirmed"],
      [9, "signed_up", "confirmed"],
      [10, "signed_up", "confirmed"],
    ],
    [
      [11, "signed_up", "confirmed"],
      [0, "signed_up", "confirmed"],
      [4, "signed_up", "confirmed"],
    ],
    [
      [1, "review", "confirmed"],
      [5, "missing_checkout", "confirmed"],
      [8, "review", "confirmed"],
      [2, "present", "confirmed"],
      [9, "present", "confirmed"],
      [3, "absent", "confirmed"],
    ],
    [
      [6, "signed_up", "confirmed"],
      [7, "signed_up", "confirmed"],
    ],
    [
      [10, "signed_up", "confirmed"],
      [11, "signed_up", "confirmed"],
      [2, "signed_up", "confirmed"],
      [3, "signed_up", "confirmed"],
      [5, "signed_up", "waitlist"],
    ],
    [[1, "signed_up", "confirmed"]],
  ];

  const shifts: ShiftWithCounts[] = plan.map((p, i) => {
    const rows = marks[i];
    return {
      id: `sh-${i}`,
      eventId: `ev-${i}`,
      qr: true,
      creditRule: "actual",
      ...p,
      filled: rows.filter((r) => r[2] === "confirmed").length,
      waitlist: rows.filter((r) => r[2] === "waitlist").length,
      checkedIn: rows.filter((r) => r[1] === "here").length,
    };
  });

  const signups: SignupRow[] = shifts.flatMap((shift, i) =>
    marks[i].map(([s, attendance, slot], j) => ({
      id: `su-${i}-${j}`,
      shiftId: shift.id,
      studentId: students[s].id,
      slot,
      waitlistPosition: slot === "waitlist" ? 1 : undefined,
      attendance,
      checkedIn: ["here", "review", "missing_checkout", "present"].includes(attendance) ? `${shift.start.slice(0, 2)}:0${j}` : undefined,
      checkedOut: attendance === "review" || attendance === "present" ? `${shift.end.slice(0, 2)}:1${j}` : undefined,
      student: students[s],
      shift,
    })),
  );
  return { shifts, signups };
}

// The front page passes a fixed instant so the server and the browser draw the same picture; the dev pages run on the clock.
export function consoleFixture(now = nowIn(fixtureTz)) {
  return { clubName: "Your School", tz: fixtureTz, goal: 20, students, ...build(now) };
}

// A picture, not a clock: the demo kiosk is frozen at this instant (twelve minutes into the shift, the code
// mid-window), so it never shows "Reconnecting" and its numbers never drift.
const at = (seconds: number) => new Date(Date.UTC(2026, 0, 1, 12) + seconds * 1000).toISOString();
export const kioskFixture = {
  shiftId: "sh-0",
  origin: "https://ourgatsby.com",
  demo: true,
  initial: {
    serverNow: at(0), windowSeconds: 30, opensAt: at(-1800), startsAt: at(-720), endsAt: at(7200),
    codes: [{ code: "GTSB-7Q4K-2M9X", from: at(-12), until: at(18) }],
    here: 4, out: 0, expected: 6, recent: [] as string[],
  },
  title: "Basketball concessions",
  when: "Today until 5:30",
};
