// Shapes mirror the schema in ADRs 0004 and 0005. A Supabase module can return these same types.
export type CreditRule = "fixed" | "actual";
export type Slot = "confirmed" | "waitlist";
export type Attendance = "signed_up" | "here" | "review" | "missing_checkout" | "present" | "absent";

export type Student = { id: string; name: string; grade: number | null };

export type Event = {
  id: string;
  title: string;
  creditRule: CreditRule;
  dropIn: boolean;
  audience?: "students" | "staff";
  importKey?: string;
};

export type Shift = {
  id: string;
  eventId: string;
  title: string;
  date: string;
  start: string;
  end: string;
  capacity: number;
  location: string;
  creditRule: CreditRule;
  qr: boolean;
  /** Grades the shift is limited to; absent means everyone. */
  grades?: number[];
  description?: string;
  /** Hours a fixed-rule shift earns. */
  fixedHours?: number;
  // Set only when an adviser cancelled it; students never get a button on one.
  cancelled?: true;
};

export type Signup = {
  id: string;
  shiftId: string;
  studentId: string;
  slot: Slot;
  waitlistPosition?: number;
  attendance: Attendance;
  checkedIn?: string;
  checkedOut?: string;
  credit?: number;
  flag?: "auto_closed" | "poster";
  club?: string;
  note?: string;
  importKey?: string;
};

export type HoursEntry = {
  id: string;
  studentId: string;
  date: string;
  label: string;
  hours: number;
  reason?: string;
  voidedReason?: string;
  importKey?: string;
};

export type HoursState = "waiting" | "credited" | "absent" | "rejected";
// canReport: a finished shift with no credit and no report yet, the only kind "This is wrong" can be sent for.
// asked: the student requested these hours themselves, rather than a shift awaiting credit.
// note: the teacher's reason on a rejected request, or on a shift report they turned down (turnedDown, with or without a reason).
export type HoursItem = { id: string; label: string; date: string; hours: number | null; state: HoursState; term: string; canReport?: boolean; asked?: boolean; reported?: boolean; live?: boolean; note?: string; turnedDown?: boolean };

// What the kiosk runs on (ADR 0057): this window's code and the next two, the server's clock and the shift's
// open, start and end, all as ISO timestamps so the screen times everything from the server.
export type KioskCodes = {
  serverNow: string;
  windowSeconds: number;
  opensAt: string;
  startsAt: string;
  endsAt: string;
  /** A teacher paused check-in: the screen gets no codes until it is resumed. */
  paused?: boolean;
  codes: { code: string; from: string; until: string }[];
};
export type KioskLive = KioskCodes & { here: number; out: number; expected: number; recent: string[] };

export type HoursRequest = { id: string; studentId: string; label: string; hours: number; status: "pending" };

export type ShiftWithCounts = Shift & { filled: number; waitlist: number; checkedIn: number };
// A name the teacher-run kiosk offers as it is typed: never more than "First L.".
export type DoorName = { person_id: string; display_name: string };

export type SignupRow = Signup & { student: Student; shift: Shift };
// joined is whether the student has signed in with the join link (a login on their roster row); only the console reads it.
export type StudentWithHours = Student & { hours: number; rank: number; joined?: boolean };

export type BatchResult = { batch_id: string; applied: number; skipped: { id: string; reason: string }[] };

export type ImportRunStatus = "planned" | "applied" | "locked" | "undone";

export type ImportRun = {
  id: string;
  number: number;
  kind: "sug" | "purge_demo";
  sourceSha256?: string;
  status: ImportRunStatus;
  decisions: Record<string, unknown>;
  report?: Record<string, unknown>;
  createdAt: string;
  appliedAt?: string;
  lockedAt?: string;
  undoneAt?: string;
  undoReason?: string;
};

export type JoinKind = "student" | "staff";
export type JoinLink = { kind: JoinKind; token: string };
// What Settings shows about the school itself: name and zone are editable by admins, the domains only by an operator (ADR 0039).
export type SchoolProfile = { name: string; timezone: string; staffDomains: string[]; studentDomains: string[] };
export type GroupMember = { personId: string; confirmed: boolean };
export type GroupWithMembers = { id: string; name: string; members: GroupMember[] };
export type JoinGroup = { id: string; name: string };
export type JoinInfo = { name: string; kind: JoinKind; member: boolean; groups: JoinGroup[] };
export type JoinProfile = { period?: number | null; groupIds?: string[] };
// One line of the People page's Staff tab: admin and signed in are who can act today, listed is an address an admin added
// that nobody has signed in with yet, and waiting is someone who asked to join and needs approval.
export type StaffRow = { id: string; name: string; email: string; state: "admin" | "joined" | "listed" | "waiting" };
export type PendingMember = { id: string; name: string; email: string; role: "student" | "staff"; grade: number | null };

// Assigning people to a shift (onb3 ask D): the admin asks, the person answers Yes, No or Maybe.
export type AssignAnswer = "pending" | "yes" | "no" | "maybe";
export type Assigned = { id: string; personId: string; name: string; role: "student" | "staff"; grade: number | null; answer: AssignAnswer; answeredAt: string | null; via: "app" | "text" | null };
export type Assignable = { personId: string; name: string; role: "student" | "staff"; grade: number | null; answer: AssignAnswer | null };
export type MyAssignment = { id: string; shiftId: string; title: string; location: string; startsAt: string; endsAt: string; answer: AssignAnswer; assignedBy: string };
