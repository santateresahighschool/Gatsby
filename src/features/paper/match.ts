// Paper In (ADR 0035): turns what the model read off a sign-in sheet into draft rows. Pure, so node:test drives it.
// Nothing here is ever credited; the admin confirms every row.

export type RawRow = { name: string; in: string | null; out: string | null };
export type Confidence = "sure" | "guess" | "none";
export type Draft = { line: number; written: string; personId: string | null; confidence: Confidence; in: string | null; out: string | null; hours: number };
export type Person = { id: string; name: string };

const SURE = 0.88;
const GUESS = 0.72;

// The model is asked for {"rows":[{name,in,out}]}; anything around the JSON, or a bare array, is tolerated.
export function parseSheet(text: string): RawRow[] {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  let rows: unknown = null;
  try {
    const c0 = text.indexOf("[");
    if (c0 >= 0 && (a < 0 || c0 < a)) throw new Error("array");
    const j = JSON.parse(a >= 0 && b > a ? text.slice(a, b + 1) : text);
    rows = Array.isArray(j) ? j : (j as { rows?: unknown }).rows;
  } catch {
    const c = text.indexOf("[");
    const d = text.lastIndexOf("]");
    try {
      rows = c >= 0 && d > c ? JSON.parse(text.slice(c, d + 1)) : null;
    } catch {
      rows = null;
    }
  }
  if (!Array.isArray(rows)) return [];
  const str = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
  return rows
    .map((r) => (r && typeof r === "object" ? (r as Record<string, unknown>) : {}))
    .map((r) => ({ name: str(r.name, 80) ?? "", in: str(r.in, 12), out: str(r.out, 12) }))
    .filter((r) => r.name || r.in || r.out)
    .slice(0, 80);
}

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// "3:05", "3.05p", "305", "15:05" -> "15:05" for a 3:00 to 6:00 pm shift. A written am or pm wins; otherwise the
// reading closest to the shift is taken, because nobody signs in to an after-school shift at 3:05 in the morning.
export function clock(raw: string | null, start: string, end: string): string | null {
  if (!raw) return null;
  const s = raw.toLowerCase().replace(/\s+/g, "");
  const m = /^(\d{1,2})(?:[:.;](\d{2})|(\d{2}))?(a|am|p|pm)?$/.exec(s);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? m[3] ?? 0);
  if (h > 23 || min > 59) return null;
  const mer = m[4]?.[0];
  if (mer && (h < 1 || h > 12)) return null;
  if (mer) return fmt(((h % 12) + (mer === "p" ? 12 : 0)) * 60 + min);
  if (h >= 13 || h === 0) return fmt(h * 60 + min);
  const a = toMin(start);
  const b = toMin(end);
  const dist = (t: number) => (t < a ? a - t : t > b ? t - b : 0);
  h = h % 12;
  const am = h * 60 + min;
  const pm = am + 720;
  return fmt(dist(pm) <= dist(am) ? pm : am);
}

// Hours between two clock times, rounded to the quarter hour; the shift's length when either is missing.
export function hoursBetween(inT: string | null, outT: string | null, start: string, end: string): number {
  const span = inT && outT ? toMin(outT) - toMin(inT) : toMin(end) - toMin(start);
  const h = Math.round((span / 60) * 4) / 4;
  return h > 0 && h <= 12 ? h : Math.max(0.25, Math.round(((toMin(end) - toMin(start)) / 60) * 4) / 4);
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s,-]/g, "")
    .trim();

// "Lopez, Maya" reads as "maya lopez".
function tokens(s: string): string[] {
  const f = fold(s);
  const parts = f.includes(",") ? [...f.split(",").slice(1), f.split(",")[0]] : [f];
  return parts.join(" ").split(/[\s-]+/).filter(Boolean);
}

function lev(a: string, b: string): number {
  if (a === b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

const sim = (a: string, b: string) => (a.length || b.length ? 1 - lev(a, b) / Math.max(a.length, b.length) : 0);

// How alike a written name and a roster name are, 0 to 1. First and last name are compared on their own so a
// middle name or a missing one costs little, and "M. Lopez" still finds Maya Lopez when she is the only Lopez.
export function nameScore(written: string, roster: string): number {
  const w = tokens(written);
  const r = tokens(roster);
  if (!w.length || !r.length) return 0;
  const whole = sim(w.join(" "), r.join(" "));
  if (w.length < 2 || r.length < 2) return whole;
  const first = w[0].length <= 2 ? (r[0].startsWith(w[0].replace(/\W/g, "")) ? 0.9 : 0) : sim(w[0], r[0]);
  const last = sim(w[w.length - 1], r[r.length - 1]);
  return Math.max(whole, 0.35 * first + 0.65 * last);
}

// Draft rows for one sheet. Students signed up for the shift break ties, a student is matched at most once (the
// better reading keeps them), and a match below the guess line is left blank for the admin rather than guessed.
export function draftRows(raw: RawRow[], roster: Person[], shift: { start: string; end: string }, signedUp: Set<string> = new Set()): Draft[] {
  const picks = raw.map((r) => {
    let best: { id: string; score: number } | null = null;
    for (const p of roster) {
      const score = Math.min(1, nameScore(r.name, p.name) + (signedUp.has(p.id) ? 0.04 : 0));
      if (!best || score > best.score) best = { id: p.id, score };
    }
    return best && best.score >= GUESS ? best : null;
  });
  const owner = new Map<string, number>();
  picks.forEach((p, i) => {
    if (!p) return;
    const j = owner.get(p.id);
    if (j === undefined || picks[j]!.score < p.score) owner.set(p.id, i);
  });
  return raw.map((r, i) => {
    const p = picks[i] && owner.get(picks[i]!.id) === i ? picks[i] : null;
    const inT = clock(r.in, shift.start, shift.end);
    const outT = clock(r.out, shift.start, shift.end);
    return {
      line: i + 1,
      written: r.name,
      personId: p?.id ?? null,
      confidence: !p ? "none" : p.score >= SURE ? "sure" : "guess",
      in: inT,
      out: outT,
      hours: hoursBetween(inT, outT, shift.start, shift.end),
    };
  });
}
