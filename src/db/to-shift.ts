// A shift row as PostgREST returns it.
export type ShiftJoin = {
  id: string;
  event_id: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  qr_enabled: boolean;
  cancelled_at: string | null;
  location: string | null;
  confirmed_count: number;
  waitlist_count: number;
  grades: number[] | null;
  // The shift's own fixed hours (set per role) win over the event's, as _credit_signup reads them.
  fixed_hours?: number | string | null;
  events: { title: string; description: string; location: string; credit_rule: string; fixed_hours: number | string };
  // PostgREST's embedded count: one number per shift instead of one row per check-in.
  sessions: { count: number }[];
};
export const SHIFT_COLS = "id, event_id, starts_at, ends_at, capacity, qr_enabled, cancelled_at, location, confirmed_count, waitlist_count, grades, fixed_hours, events(title, description, location, credit_rule, fixed_hours)";

// The two things a shift row says that students act on: where it is (the adviser's per-shift room wins over the event's) and whether it was cancelled.
export const shiftFacts = (s: ShiftJoin): { location: string; cancelled?: true } => ({ location: s.location || s.events.location, ...(s.cancelled_at ? { cancelled: true as const } : {}) });
