import type { Attendance, SignupRow } from "@/db/types";
import type { GlyphState } from "@/ui/glyph";

export const ATTENDANCE: { id: Attendance; label: string }[] = [
  { id: "signed_up", label: "Signed up" },
  { id: "here", label: "Here" },
  { id: "review", label: "In review" },
  { id: "missing_checkout", label: "No check-out" },
  { id: "present", label: "Present" },
  { id: "absent", label: "Absent" },
];

export function statusOf(r: SignupRow): { glyph: GlyphState; label: string } {
  if (r.slot === "waitlist") return { glyph: "waitlist", label: `Waitlist ${r.waitlistPosition ?? ""}`.trim() };
  switch (r.attendance) {
    case "here":
      return { glyph: "live", label: "Here" };
    case "review":
      return { glyph: "review", label: "In review" };
    case "missing_checkout":
      return { glyph: "review", label: "No check-out" };
    case "present":
      return { glyph: "done", label: "Present" };
    case "absent":
      return { glyph: "absent", label: "Absent" };
    default:
      return { glyph: "open", label: "Signed up" };
  }
}

export type Column = "signed" | "here" | "present" | "absent" | "waitlist";

export const COLUMNS: { id: Column; label: string }[] = [
  { id: "signed", label: "Signed up" },
  { id: "here", label: "Here now" },
  { id: "present", label: "Present" },
  { id: "absent", label: "Absent" },
  { id: "waitlist", label: "Waitlist" },
];

export function columnOf(r: SignupRow): Column {
  if (r.slot === "waitlist") return "waitlist";
  if (r.attendance === "here" || r.attendance === "missing_checkout") return "here";
  if (r.attendance === "present" || r.attendance === "review") return "present";
  if (r.attendance === "absent") return "absent";
  return "signed";
}
