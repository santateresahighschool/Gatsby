import type { KioskCodes } from "@/db/types";

// The kiosk's clock (ADR 0057). The screen never trusts its own time: every fetch measures how far the device
// clock is from the server's, and the code, the progress bar, the phase and the shift timer all read server time.
// Codes arrive three at a time, so the QR changes on the dot from what is already here, and a dropped network
// only shows once the prepared codes run out.

export type Prepared = {
  offset: number; // server minus device, in ms
  windowMs: number;
  opensAt: number;
  startsAt: number;
  endsAt: number;
  paused: boolean;
  codes: { code: string; from: number; until: number }[];
};

export type Phase = "early" | "open" | "paused" | "ended";

// The round trip is split evenly, so a slow network moves the guess by half its delay at most.
export function prepare(c: KioskCodes, sentAt: number, receivedAt: number): Prepared {
  return {
    offset: Date.parse(c.serverNow) - (sentAt + receivedAt) / 2,
    windowMs: c.windowSeconds * 1000,
    opensAt: Date.parse(c.opensAt),
    startsAt: Date.parse(c.startsAt),
    endsAt: Date.parse(c.endsAt),
    paused: c.paused === true,
    codes: c.codes.map((x) => ({ code: x.code, from: Date.parse(x.from), until: Date.parse(x.until) })),
  };
}

export const serverTime = (p: Prepared, device: number) => device + p.offset;

// The code for this instant and how many prepared codes come after it; null once they have all run out.
export function currentCode(p: Prepared, now: number) {
  const i = p.codes.findIndex((c) => c.from <= now && now < c.until);
  if (i < 0) return null;
  return { ...p.codes[i], ahead: p.codes.length - 1 - i };
}

// Ask the server again before the last prepared code is the one on screen.
export const needsSync = (p: Prepared, now: number) => (currentCode(p, now)?.ahead ?? 0) < 2 && now >= p.opensAt && now <= p.endsAt;

export function phase(p: Prepared, now: number): Phase {
  if (now < p.opensAt) return "early";
  if (now > p.endsAt) return "ended";
  return p.paused ? "paused" : "open";
}

// "4:07" or "1:04:07". Negative input reads as zero. A countdown rounds up so it never shows 0:00 before it
// reaches zero, and the screen changes phase on the dot.
export function stopwatch(ms: number, countdown = false) {
  const t = Math.max(0, (countdown ? Math.ceil : Math.floor)(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

// The calm line under the code: time into the shift, or until it starts, frozen at the shift's length once over.
export function shiftTimer(p: Prepared, now: number) {
  if (now < p.startsAt) return { label: "Starts in", value: stopwatch(p.startsAt - now, true) };
  if (now > p.endsAt) return { label: "Shift ran", value: stopwatch(p.endsAt - p.startsAt) };
  return { label: "Elapsed", value: stopwatch(now - p.startsAt) };
}
