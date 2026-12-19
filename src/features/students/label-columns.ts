"use server";

// Leftover columns only (ADR 0075): the importer's rules name every column they can, and what stays unnamed is shown to
// Jev as a heading plus the shape of three cells (letters as a, digits as 9), never the cells, because they hold
// minors' names and addresses. Any failure, a missing key included, returns no labels and the person picks as before.

import type { Mapped } from "./roster-parse";

export type Leftover = { col: number; header: string; shape: string[] };
export type Label = { col: number; field: Exclude<Mapped, null> };

const FIELDS = { name: "a full name", first: "a first name", last: "a last name", email: "an email address", grade: "a school grade from 9 to 12", hours: "a number of service hours", skip: "none of these: an id, date, note or anything else" };
const MIN = 0.7;

export async function labelColumns(cols: Leftover[]): Promise<Label[]> {
  const key = process.env.TYPESAFE_API_KEY;
  if (!key || process.env.JEV_OFF === "1" || !cols.length || cols.length > 12) return [];
  const questions = Object.fromEntries(cols.map((c) => [`c${c.col}`, { type: "choice", instructions: "What does this spreadsheet column hold?", criteria: FIELDS }]));
  const state = { columns: cols.map((c) => ({ id: `c${c.col}`, heading: c.header.slice(0, 60), cellShapes: c.shape.slice(0, 3).map((x) => x.slice(0, 24)) })) };
  try {
    const res = await fetch("https://api.typesafe.ai/v1/systemone", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: "jev-latest", state, questions }),
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const { answers } = (await res.json()) as { answers?: Record<string, { choice?: string; probabilities?: Record<string, number> }> };
    return cols.flatMap((c) => {
      const a = answers?.[`c${c.col}`];
      const field = a?.choice as Label["field"] | "skip" | undefined;
      return field && field !== "skip" && field in FIELDS && (a?.probabilities?.[field] ?? 0) >= MIN ? [{ col: c.col, field }] : [];
    });
  } catch {
    // Offline, slow or malformed: a guess was only ever a shortcut, so the mapper simply stays as the rules left it.
    return [];
  }
}
