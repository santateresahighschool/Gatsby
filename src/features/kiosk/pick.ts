import type { Shift } from "@/db/types";

type Clock = { date: string; time: string };

// /kiosk opens the shift in progress on its own; with two or more at once it lists them. With none in progress it lists the QR shifts still ahead, today first,
// so a teacher who opens the kiosk early or between shifts picks one instead of bouncing back to the console.
export function pickKiosk<S extends Pick<Shift, "id" | "date" | "start" | "end" | "qr">>(shifts: S[], now: Clock, limit = 6): { open: string } | { choices: S[] } {
  const qr = shifts.filter((s) => s.qr);
  const live = qr.filter((s) => s.date === now.date && s.start <= now.time && now.time < s.end);
  if (live.length === 1) return { open: live[0].id };
  const ahead = qr.filter((s) => s.date > now.date || (s.date === now.date && now.time < s.end));
  ahead.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  return { choices: ahead.slice(0, limit) };
}
