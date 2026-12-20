// Pure helpers for the People list: finding, ordering and exporting. Kept out of the view so they can be tested.
import type { StudentRow } from "@/features/teacher/store";

type Row = Pick<StudentRow, "name" | "grade" | "hours" | "goal">;

export const NO_GRADE = "none";
export const gradeKey = (s: Pick<Row, "grade">) => (s.grade == null ? NO_GRADE : String(s.grade));

// Every word typed must appear somewhere in the name, in any order, so "okoye kai" finds "Kai Okoye".
export function nameMatches(name: string, query: string): boolean {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const hay = name.toLowerCase();
  return words.every((w) => hay.includes(w));
}

// Sort keys: "" is the roster's own order, then a header's first click and second click. Rows with no grade always sink.
export const SORTS = { hours: ["high", "low"], name: ["name", "name-desc"], grade: ["grade", "grade-desc"] } as const;
export type SortCol = keyof typeof SORTS;
export const nextSort = (col: SortCol, cur: string): string | null => {
  const [first, second] = SORTS[col];
  return cur === first ? second : cur === second ? null : first;
};

export function sortRows<T extends Row>(list: T[], sort: string, behind: boolean): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  switch (sort) {
    case "high":
      return list.sort((a, b) => b.hours - a.hours);
    case "low":
      return list.sort((a, b) => a.hours - b.hours);
    case "name":
      return list.sort(byName);
    case "name-desc":
      return list.sort((a, b) => byName(b, a));
    case "grade":
    case "grade-desc": {
      const dir = sort === "grade" ? 1 : -1;
      return list.sort((a, b) => (a.grade == null ? 1 : 0) - (b.grade == null ? 1 : 0) || (a.grade != null && b.grade != null ? (a.grade - b.grade) * dir : 0) || byName(a, b));
    }
    default:
      return behind ? list.sort((a, b) => b.goal - b.hours - (a.goal - a.hours)) : list;
  }
}

// A spreadsheet runs a cell that starts with = + - @ as a formula, so text cells get an apostrophe in front; the quotes follow CSV rules.
export function csvCell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function hoursCsv(students: Row[], term: string): { filename: string; text: string } {
  const lines = [["Name", "Grade", "Hours", "Goal", "Met goal"], ...students.map((s) => [s.name, s.grade ?? "", Math.round(s.hours * 100) / 100, s.goal, s.hours >= s.goal ? "Yes" : "No"])];
  const slug = term.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return { filename: `hours${slug ? `-${slug}` : ""}.csv`, text: lines.map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n" };
}

export function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob(["﻿", text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
