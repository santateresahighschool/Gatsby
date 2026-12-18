// Turns pasted or dropped CSV or tab-separated text into name, email and grade, and nothing else (ADR 0041).
// Pure on purpose: the server judges every row again, this only finds the columns.

export type RosterRow = { name: string; email: string; grade: string };

const FIRST = /^(first|firstname|givenname|preferredfirst)$/;
const LAST = /^(last|lastname|surname|familyname)$/;
const NAME = /^(name|fullname|student|studentname)$/;
const EMAIL = /^(email|emailaddress|studentemail|schoolemail|mail)$/;
const GRADE = /^(grade|gradelevel|gr|class|year)$/;

const key = (h: string) => h.toLowerCase().replace(/[^a-z]/g, "");

// One pass over the text: quotes may hold commas, tabs and line breaks; "" is a literal quote.
export function cells(text: string): string[][] {
  const sep = text.split("\n", 1)[0].includes("\t") ? "\t" : ",";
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

// "Grade 11", "11th" and "11" all read as 11; anything else is left for the server to refuse.
const gradeOf = (g: string) => g.match(/\b(9|10|11|12)(st|nd|rd|th)?\b/i)?.[1] ?? g;

// "Ruiz, Ana" in a single name column is Ana Ruiz.
const flip = (n: string) => (/^[^,]+,[^,]+$/.test(n) ? n.split(",").map((p) => p.trim()).reverse().join(" ") : n);

export function parseRoster(text: string): RosterRow[] {
  const all = cells(text.replace(/^﻿/, ""));
  if (!all.length) return [];
  const head = all[0].map(key);
  const find = (re: RegExp) => head.findIndex((h) => re.test(h));
  let email = find(EMAIL);
  const hasHeader = email >= 0;
  const first = find(FIRST);
  const last = find(LAST);
  let name = find(NAME);
  let grade = find(GRADE);
  const rows = hasHeader ? all.slice(1) : all;
  if (!hasHeader) {
    // No header: find the email column by its @ and read the rest as name then grade.
    email = all[0].findIndex((c) => c.includes("@"));
    if (email < 0) email = 1;
    name = email === 0 ? 1 : 0;
    grade = all[0].length - 1 === email ? -1 : all[0].length - 1;
  }
  return rows.map((r) => {
    const given = first >= 0 || last >= 0 ? [r[first], r[last]].filter(Boolean).join(" ") : "";
    return { name: flip(given || r[name] || ""), email: r[email] ?? "", grade: gradeOf(r[grade] ?? "") };
  });
}
