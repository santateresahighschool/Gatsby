// Turns pasted or dropped CSV or tab-separated text into name, email and grade, and nothing else (ADR 0041).
// Pure on purpose: the server judges every row again, this only finds the columns. Detection is deterministic
// (header aliases, then what the cells look like) and returns one verdict per column, so a later step can hand
// only the low-confidence ones to a model.

export type RosterRow = { name: string; email: string; grade: string };
export type Field = "first" | "last" | "name" | "email" | "grade" | "id" | "period";
export type Detected = { field: Field | null; confidence: number };
// What the mapper lets a person pick: id and period are recognised only so they are never mistaken for a name or grade.
export type Mapped = Exclude<Field, "id" | "period"> | null;

const ALIASES: Record<Field, RegExp> = {
  first: /^(first|firstname|fname|givenname|given|preferredfirst|preferredfirstname|legalfirstname|studentfirstname|firstnamelegal)$/,
  last: /^(last|lastname|lname|surname|familyname|legallastname|studentlastname|lastnamelegal)$/,
  name: /^(name|fullname|student|studentname|displayname|sortablename|lastfirst|firstlast|studentfullname|learner|pupil)$/,
  email: /^(email|emailaddress|studentemail|studentemailaddress|schoolemail|mail|primaryemail|googleemail|useremail|emailaddress1|loginemail)$/,
  grade: /^(grade|gradelevel|gradelvl|grd|gr|currentgrade|studentgrade|gradeinschool|yearlevel)$/,
  id: /^(id|studentid|studentnumber|studentno|idnumber|sisid|sisuserid|localid|stateid|osis|userid|canvasid|canvasuserid|sisloginid|studentidnumber|permid)$/,
  period: /^(period|per|pd|section|sectionname|homeroom|advisory|course|coursename|classperiod|hr|block)$/,
};
const LOOSE: [Field, RegExp][] = [
  ["email", /e-?mail/],
  ["first", /first/],
  ["last", /(last|sur)name|^last/],
  ["grade", /grade/],
  ["period", /period|homeroom|advisory/],
  ["id", /(student|sis|local|state)(id|number|no)\b|^id/],
  ["name", /name/],
];
const EXACT = 0.95;
const LOOSE_HIT = 0.75;

const key = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");
const EMAILISH = /^[^@\s]+@[^@\s]+\.[^@\s.]+$/;
const GRADE_WORD: Record<string, string> = { freshman: "9", freshmen: "9", sophomore: "10", junior: "11", senior: "12" };
const GRADEISH = /^(grade\s*|gr\.?\s*|g)?:?\s*(0?9|10|11|12)(st|nd|rd|th)?(\s*grade)?$|^(freshman|freshmen|sophomore|junior|senior)$/i;

// The delimiter is the most common of tab, comma and semicolon in the first line, outside quotes (Excel in many
// locales writes semicolons). Ties go to tab, then comma.
function delimiter(text: string): string {
  const n: Record<string, number> = { "\t": 0, ",": 0, ";": 0 };
  let quoted = false;
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && (c === "\n" || c === "\r")) break;
    else if (!quoted && c in n) n[c]++;
  }
  return (["\t", ",", ";"] as const).reduce((best, d) => (n[d] > n[best] ? d : best), "," as string);
}

// One pass over the text: quotes may hold separators and line breaks; "" is a literal quote. A leading BOM goes.
export function cells(text: string): string[][] {
  text = text.replace(/^﻿/, "");
  const sep = delimiter(text);
  const out: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  const end = () => {
    row.push(cur.trim());
    cur = "";
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) end();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      end();
      if (row.some(Boolean)) out.push(row);
      row = [];
    } else cur += c;
  }
  end();
  if (row.some(Boolean)) out.push(row);
  return out;
}

// A first row that holds an address is data. Otherwise it is read as headings.
export const looksLikeHeader = (first: string[]) => !first.some((c) => EMAILISH.test(c));

// "Grade 11", "09", "11th" and "junior" all read as 11 style numbers; anything else is left for the server to refuse.
export function gradeOf(g: string): string {
  const w = GRADE_WORD[g.trim().toLowerCase()];
  if (w) return w;
  return g.match(/(?<!\d)0?(9|10|11|12)(?!\d)/)?.[1] ?? g.trim();
}

// "Ruiz, Ana" in a single name column is Ana Ruiz.
const flip = (n: string) => (/^[^,]+,[^,]+$/.test(n) ? n.split(",").map((p) => p.trim()).reverse().join(" ") : n);

const share = (vals: string[], ok: (v: string) => boolean) => (vals.length ? vals.filter(ok).length / vals.length : 0);

// One verdict per column. `header` is null when the file has no heading row; `sample` is the first data rows.
export function detectColumns(header: string[] | null, sample: string[][]): Detected[] {
  const width = Math.max(header?.length ?? 0, ...sample.map((r) => r.length), 0);
  const cols = Array.from({ length: width }, (_, c) => sample.map((r) => r[c] ?? "").filter(Boolean));
  const found: Detected[] = cols.map((vals, c): Detected => {
    const k = key(header?.[c] ?? "");
    if (k) {
      for (const f of Object.keys(ALIASES) as Field[]) if (ALIASES[f].test(k)) return { field: f, confidence: EXACT };
      for (const [f, re] of LOOSE) if (re.test(k)) return { field: f, confidence: LOOSE_HIT };
    }
    if (!vals.length) return { field: null, confidence: 1 };
    // No usable heading: judge by the cells.
    if (share(vals, (v) => EMAILISH.test(v)) >= 0.6) return { field: "email", confidence: 0.7 };
    if (share(vals, (v) => GRADEISH.test(v)) >= 0.8) return { field: "grade", confidence: 0.65 };
    if (!k && share(vals, (v) => /[a-z]/i.test(v) && !/\d/.test(v)) >= 0.8) return { field: "name", confidence: 0.5 };
    return { field: null, confidence: 0.3 };
  });
  // Two unlabeled name-like columns are first then last, so a surname is never dropped.
  const guessed = found.flatMap((d, c) => (d.field === "name" && d.confidence <= 0.5 ? [c] : []));
  if (guessed.length === 2) {
    found[guessed[0]] = { field: "first", confidence: 0.5 };
    found[guessed[1]] = { field: "last", confidence: 0.5 };
  }
  // Each field lives in one column: the most confident wins, the earliest on a tie. Full name gives way to first and last.
  const best = new Map<Field, number>();
  found.forEach((d, c) => {
    if (d.field && (!best.has(d.field) || d.confidence > found[best.get(d.field)!].confidence)) best.set(d.field, c);
  });
  const split = best.has("first") && best.has("last");
  return found.map((d, c) => (d.field && (best.get(d.field) !== c || (split && d.field === "name")) ? { field: null, confidence: 0.2 } : d));
}

// Detection as the mapper wants it: id and period are not stored, so they start as skipped.
export const mappingOf = (d: Detected[]): Mapped[] => d.map((x) => (x.field === "id" || x.field === "period" ? null : x.field));

export function buildRows(body: string[][], map: Mapped[]): RosterRow[] {
  const at = (f: Mapped) => map.indexOf(f);
  const [first, last, name, email, grade] = (["first", "last", "name", "email", "grade"] as const).map(at);
  return body.map((r) => {
    const given = first >= 0 || last >= 0 ? [r[first], r[last]].filter(Boolean).join(" ") : "";
    return { name: flip(given || r[name] || ""), email: r[email] ?? "", grade: gradeOf(r[grade] ?? "") };
  });
}

// Text in, rows out, with every default taken.
export function parseRoster(text: string): RosterRow[] {
  const all = cells(text);
  if (!all.length) return [];
  const head = looksLikeHeader(all[0]);
  const body = head ? all.slice(1) : all;
  return buildRows(body, mappingOf(detectColumns(head ? all[0] : null, body.slice(0, 20))));
}
