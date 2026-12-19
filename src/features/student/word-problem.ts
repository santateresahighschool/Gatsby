// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { scanError } from "./check-in-result.ts";
import type { Tapped } from "./word-action";

export const NO_SIGNAL = "No signal. Move closer to the door and tap again.";
const SCREEN_ERRORS = ["not_signed_up", "waitlisted", "no_shift", "wrong_room", "no_word", "paused"];

// What a failed picture tap tells the student: a line to show, or a redirect to the error screen.
export function tapProblem(r: Extract<Tapped, { ok: false }>): { say: string } | { go: string } {
  if (r.error === "wrong_word") return { say: r.left ? "Not that one. One try left." : "Not that one. Ask your adviser." };
  if (r.error === "rate_limited") return { say: "Too many wrong taps. Ask your adviser." };
  if (r.error === "offline") return { say: NO_SIGNAL };
  if (SCREEN_ERRORS.includes(r.error)) return { go: `error:${r.error}` };
  return { say: scanError(r.error) };
}

// Red on the violet accent screen is about 1.2:1, so the line goes white there.
export function problemClass(tone: "light" | "accent") {
  return tone === "accent" ? "mt-3 rounded-control bg-white/15 px-3 py-2 font-medium text-white" : "mt-3 text-bad";
}
