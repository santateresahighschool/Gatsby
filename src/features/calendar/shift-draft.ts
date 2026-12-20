// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { minutes } from "../../lib/time.ts";

export const DEFAULT_START = "15:00";
export const DEFAULT_MINUTES = 90;

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Moving Start carries End along, so the shift keeps its length (90 minutes when End was not after Start). Capped at 23:59 so it stays on one day.
export function endFor(start: string, end: string, nextStart: string): string {
  if (!nextStart) return end;
  const was = start && end && minutes(end) > minutes(start) ? minutes(end) - minutes(start) : DEFAULT_MINUTES;
  return hhmm(Math.min(minutes(nextStart) + was, 23 * 60 + 59));
}

// The next half hour at or after the clock, so a shift made this evening does not start in the past. Never past 23:30.
export function nextHalfHour(time: string): string {
  const m = minutes(time);
  return hhmm(Math.min(Math.ceil(m / 30) * 30, 23 * 60 + 30));
}

// 3:00 PM, unless the date is today and that time has already gone by.
export function defaultTimes(date: string, today: string, now: string): { start: string; end: string } {
  const start = date === today && minutes(DEFAULT_START) <= minutes(now) ? nextHalfHour(now) : DEFAULT_START;
  return { start, end: endFor(start, "", start) };
}

type Check = { title: string; date: string; start: string; end: string; capacity: number };

// The first reason Create shift cannot go ahead, in the order a person fills the form; null when it can.
export function problem(d: Check, today: string, now: string): string | null {
  if (d.title.trim() === "") return "Add a title.";
  if (d.date === "") return "Pick a date.";
  if (!d.start || !d.end || d.end <= d.start) return "End has to be after start.";
  if (!Number.isInteger(d.capacity) || d.capacity < 1) return "Capacity has to be at least 1.";
  if (d.date < today || (d.date === today && minutes(d.end) <= minutes(now))) return "That shift is already over.";
  return null;
}

// The first reason Save cannot go ahead on an edit; an end at 00:00 is midnight after the shift's day, as the database stores it. `taken` is who is confirmed now.
export function editProblem(d: Check, taken: number): string | null {
  if (d.title.trim() === "") return "Add a title.";
  if (d.date === "") return "Pick a date.";
  if (!d.start || !d.end || (d.end <= d.start && d.end !== "00:00")) return "End has to be after start.";
  if (!Number.isInteger(d.capacity) || d.capacity < 1) return "Capacity has to be at least 1.";
  if (d.capacity < taken) return `${taken} students are signed up.`;
  return null;
}
