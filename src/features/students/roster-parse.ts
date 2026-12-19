// Turns pasted or dropped CSV or tab-separated text into name, email, grade and past hours, and nothing else (ADR 0041, 0075).
// Pure on purpose: the server judges every row again, this only finds the columns. Detection is deterministic
// (header aliases, then what the cells look like) and returns one verdict per column, so a later step can hand
// only the low-confidence ones to a model.

export type RosterRow = { name: string; email: string; grade: string; hours?: string; role?: "staff" };
export type Field = "first" | "last" | "name" | "email" | "grade" | "hours" | "id" | "period" | "group";
export type Detected = { field: Field | null; confidence: number };
// What the mapper lets a person pick: id, period and group are recognised only so they are never mistaken for a name or grade.
export type Mapped = Exclude<Field, "id" | "period" | "group"> | null;

const ALIASES: Record<Field, RegExp> = {
  first: /^(first|firstname|fname|givenname|given|preferredfirst|preferredfirstname|legalfirstname|studentfirstname|firstnamelegal)$/,
  last: /^(last|lastname|lname|surname|familyname|legallastname|studentlastname|lastnamelegal)$/,
  name: /^(name|fullname|student|studentname|displayname|sortablename|lastfirst|firstlast|studentfullname|learner|pupil)$/,
  email: /^(email|emailaddress|studentemail|studentemailaddress|schoolemail|mail|primaryemail|googleemail|useremail|emailaddress1|loginemail)$/,
  grade: /^(grade|gradelevel|gradelvl|grd|gr|currentgrade|studentgrade|gradeinschool|yearlevel)$/,
  id: /^(id|studentid|studentnumber|studentno|idnumber|sisid|sisuserid|localid|stateid|osis|userid|canvasid|canvasuserid|sisloginid|studentidnumber|permid)$/,
  period: /^(period|per|pd|section|sectionname|homeroom|advisory|course|coursename|classperiod|hr|block)$/,
  hours: /^(hours|hrs|totalhours|totalhrs|servicehours|communityservicehours|volunteerhours|hoursworked|hoursearned|hourscompleted|hourstotal|credithours|asbhours|total)$/,
  group: /^(group|groups|tablegroup|team|committee|officer|club)$/,
};
const LOOSE: [Field, RegExp][] = [
  ["email", /e-?mail/],
  ["first", /first/],
  ["last", /(last|sur)name|^last/],
  ["grade", /grade/],
  ["hours", /hours|hrs/],
  ["period", /period|homeroom|advisory/],
  ["id", /(student|sis|local|state)(id|number|no)\b|^id/],
  ["name", /name/],
];
// A column about someone else is never a student's: "Parent Email" must not become the address an account is made on.
const OTHER_PERSON = /(^|[^a-z])(parent|guardian|mom|mother|dad|father|contact|emergency)/i;
const EXACT = 0.95;
const LOOSE_HIT = 0.75;

const key = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");
const EMAILISH = /^[^@\s]+@[^@\s]+\.[^@\s.]+$/;

// "Ana Ruiz <ana@x.org>" (copied from Gmail or a Classroom invite), "mailto:ana@x.org" and "ana@x.org." each hold one address;
// the display name, when there is one, comes back too.
export function addressOf(cell: string): { email: string; display: string } {
  const m = cell.match(/^(.*?)<\s*(?:mailto:)?([^<>\s]+@[^<>\s]+)\s*>/i);
  const raw = m ? m[2] : cell.replace(/^\s*mailto:/i, "");
  return { email: raw.replace(/^["'(<[\s]+|["')>\].,;:\s]+$/g, ""), display: m ? m[1].replace(/["']/g, "").trim() : "" };
}
const isEmail = (c: string) => EMAILISH.test(addressOf(c).email);

// "ana.ruiz27@sths.example" is Ana Ruiz: the part before the @, split at dots, dashes and underscores, trailing digits dropped.
export function nameFromEmail(email: string): string {
  if (!EMAILISH.test(email)) return "";
  return email
    .split("@")[0]
    .split(/[._+-]+/)
    .map((p) => p.replace(/\d+$/, ""))
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase())
    .join(" ");
}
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

// A first row that holds an address is data. A row whose labels are ones we know (Name, Email, Grade...) is headings. A row
// that is neither is headings only when addresses show up below it; a plain list of names has no heading row.
const labelled = (c: string) => {
  const k = key(c);
  return !!k && (Object.values(ALIASES).some((re) => re.test(k)) || LOOSE.some(([f, re]) => (f === "email" || f === "grade" || f === "hours" || f === "name") && re.test(k)));
};
export const looksLikeHeader = (first: string[], rest: string[][] = []) => !first.some(isEmail) && (first.some(labelled) || rest.some((r) => r.some(isEmail)));

// What stops an import before it starts: no email column. Names are not needed, they can come from the addresses.
export function hintFor(map: Mapped[], body: string[][]): string | null {
  if (map.includes("email")) return null;
  return body.slice(0, 50).some((r) => r.some(isEmail)) ? "Pick the email column." : "No email addresses found. Gatsby adds students by school email.";
}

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
    if (OTHER_PERSON.test(header?.[c] ?? "")) return { field: null, confidence: 1 };
    if (k) {
      for (const f of Object.keys(ALIASES) as Field[]) if (ALIASES[f].test(k)) return { field: f, confidence: EXACT };
      for (const [f, re] of LOOSE) if (re.test(k)) return { field: f, confidence: LOOSE_HIT };
    }
    if (!vals.length) return { field: null, confidence: 1 };
    // No usable heading: judge by the cells.
    if (share(vals, isEmail) >= 0.6) return { field: "email", confidence: 0.7 };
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
  return realign(found.map((d, c) => (d.field && (best.get(d.field) !== c || (split && d.field === "name")) ? { field: null, confidence: 0.2 } : d)), cols);
}

// An unquoted "Ruiz, Ana" is two cells, so every heading sits one column left of its data. When the column called Email
// holds no addresses and another column is mostly addresses, the addresses win: Email moves there, the two name cells
// before it become last and first, and a grade column that was shifted away is found again.
function realign(out: Detected[], cols: string[][]): Detected[] {
  const e = out.findIndex((d) => d.field === "email");
  if (e < 0 || !cols[e].length || share(cols[e], isEmail) > 0.2) return out;
  let at = -1;
  cols.forEach((vals, c) => {
    const s = share(vals, isEmail);
    if (c !== e && s >= 0.6 && (at < 0 || s > share(cols[at], isEmail))) at = c;
  });
  if (at < 0) return out;
  const next = out.slice();
  next[at] = { field: "email", confidence: 0.7 };
  next[e] = { field: null, confidence: 0.2 };
  const n = e - 1;
  if (n >= 0 && next[n].field === "name" && share(cols[e], (v) => /^[a-z][a-z '’.-]*$/i.test(v)) >= 0.8) {
    next[n] = { field: "last", confidence: 0.6 };
    next[e] = { field: "first", confidence: 0.6 };
  }
  const g = cols.findIndex((vals, c) => next[c].field === null && vals.length > 0 && share(vals, (v) => GRADEISH.test(v)) >= 0.8);
  if (g >= 0 && !next.some((d) => d.field === "grade")) next[g] = { field: "grade", confidence: 0.6 };
  return next;
}

// Detection as the mapper wants it: id, period and group are not stored here, so they start as skipped.
export const mappingOf = (d: Detected[]): Mapped[] => d.map((x) => (x.field === "id" || x.field === "period" || x.field === "group" ? null : x.field));

// A number from a cell like "12", "12.5 hrs" or "1,250"; a cell with no number is nothing.
export function hoursOf(h: string): string {
  const n = Number(h.replace(/,/g, "").match(/\d+(\.\d+)?/)?.[0]);
  return Number.isFinite(n) && n > 0 ? String(Math.round(n * 100) / 100) : "";
}

// A report with one line per signup repeats each address; with hours mapped, a repeated address is one person whose
// hours add up, and the first line's name and grade stand.
export function buildRows(body: string[][], map: Mapped[]): RosterRow[] {
  const at = (f: Mapped) => map.indexOf(f);
  const [first, last, name, email, grade, hours] = (["first", "last", "name", "email", "grade", "hours"] as const).map(at);
  const rows = body.map((r): RosterRow => {
    const given = first >= 0 || last >= 0 ? [r[first], r[last]].filter(Boolean).join(" ") : "";
    const a = addressOf(r[email] ?? "");
    return { name: flip(given || r[name] || a.display || (first < 0 && last < 0 && name < 0 ? nameFromEmail(a.email) : "")), email: a.email, grade: gradeOf(r[grade] ?? ""), ...(hours >= 0 ? { hours: hoursOf(r[hours] ?? "") } : {}) };
  });
  if (hours < 0) return rows;
  const seen = new Map<string, RosterRow>();
  const out: RosterRow[] = [];
  for (const row of rows) {
    const k = row.email.trim().toLowerCase();
    const prior = k ? seen.get(k) : undefined;
    if (!prior) {
      if (k) seen.set(k, row);
      out.push(row);
    } else if (row.hours) prior.hours = String(Math.round((Number(prior.hours || 0) + Number(row.hours)) * 100) / 100);
  }
  return out;
}

// Text in, rows out, with every default taken.
export function parseRoster(text: string): RosterRow[] {
  const all = cells(text);
  if (!all.length) return [];
  const head = looksLikeHeader(all[0], all.slice(1));
  const body = head ? all.slice(1) : all;
  return buildRows(body, mappingOf(detectColumns(head ? all[0] : null, body.slice(0, 20))));
}

// Columns the rules could not name that still hold something, with each one's heading and the shape of its first cells
// (letters as a, digits as 9) so a model can be asked about them without being shown anyone's data.
export function leftovers(header: string[] | null, body: string[][], detected: Detected[]): { col: number; header: string; shape: string[] }[] {
  return detected.flatMap((d, col) => {
    const cells = body.map((r) => r[col] ?? "").filter(Boolean);
    if (d.field !== null || d.confidence !== 0.3 || !cells.length) return [];
    return [{ col, header: header?.[col] ?? "", shape: [...new Set(cells.slice(0, 20).map((v) => v.slice(0, 24).replace(/[a-z]/gi, "a").replace(/\d/g, "9")))].slice(0, 3) }];
  });
}
