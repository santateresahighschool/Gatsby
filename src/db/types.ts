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

export type HoursState = "waiting" | "credited" | "absent";
export type HoursItem = { id: string; label: string; date: string; hours: number | null; state: HoursState; term: string };

export type KioskCode = { code: string; secondsLeft: number };

export type HoursRequest = { id: string; studentId: string; label: string; hours: number; status: "pending" };

export type ShiftWithCounts = Shift & { filled: number; waitlist: number; checkedIn: number };
// A name the teacher-run kiosk offers as it is typed: never more than "First L.".
export type DoorName = { person_id: string; display_name: string };

export type SignupRow = Signup & { student: Student; shift: Shift };
export type StudentWithHours = Student & { hours: number; rank: number };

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

export type PurchaseStatus = "requested" | "approved" | "denied" | "withdrawn";

export type PurchaseRequest = {
  id: string;
  title: string;
  amountCents: number;
  account: string;
  note?: string;
  status: PurchaseStatus;
  requestedBy: { id: string; name: string };
  requestedAt: string;
  decidedBy?: string;
  decidedAt?: string;
  reason?: string;
};
