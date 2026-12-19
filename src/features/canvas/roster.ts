// Turns Canvas's student list and section list into roster rows (ADR 0078). Pure: the server module fetches, this decides.
// Canvas has no grade level, so grade stays empty and the importer asks once (ADR 0067). Period comes from the section name.

export type CanvasUser = { name?: string; sortable_name?: string; email?: string; login_id?: string; enrollments?: { course_section_id?: number; type?: string }[] };
export type CanvasSection = { id: number; name?: string };
export type PulledStudent = { name: string; email: string; period: string; sectionId: number | null };
export type PulledSection = { id: number; label: string; count: number };

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s.]+$/;

// "P-LEADERSHIP: SOCIAL & CIVIC - Y1140XX - PHAM - Period 05" becomes "Period 5, Leadership: social & civic".
export function sectionLabel(name: string): string {
  const n = name.trim();
  const period = n.match(/\b(?:period|per|pd)\.?\s*0*(\d{1,2})\b/i)?.[1];
  const course = n.split(/\s+-\s+/)[0].replace(/^p-/i, "").trim();
  const pretty = course ? course.charAt(0).toUpperCase() + course.slice(1).toLowerCase() : "";
  const label = period ? (pretty && pretty.toLowerCase() !== n.toLowerCase() ? `Period ${period}, ${pretty}` : `Period ${period}`) : n;
  return label.length > 48 ? `${label.slice(0, 47)}…` : label;
}

// Canvas sorts "Last, First" under sortable_name and gives the display name as written; the display name is what the student uses.
const nameOf = (u: CanvasUser) => (u.name ?? "").trim() || (u.sortable_name ?? "").split(",").reverse().join(" ").trim();
const emailOf = (u: CanvasUser) => [u.email, u.login_id].map((x) => (x ?? "").trim().toLowerCase()).find((x) => EMAIL.test(x)) ?? "";

// One row per student; a student in two sections lands in the first, and rows with no name are dropped.
export function pullStudents(users: CanvasUser[], sections: CanvasSection[]): { students: PulledStudent[]; sections: PulledSection[] } {
  const byId = new Map(sections.map((s) => [s.id, sectionLabel(s.name ?? "")] as const));
  const seen = new Set<string>();
  const students: PulledStudent[] = [];
  for (const u of users) {
    const name = nameOf(u);
    if (!name) continue;
    const email = emailOf(u);
    const sec = u.enrollments?.find((e) => e.course_section_id !== undefined && (e.type ?? "StudentEnrollment") === "StudentEnrollment")?.course_section_id ?? null;
    const key = email || name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    students.push({ name, email, period: (sec !== null && byId.get(sec)) || "", sectionId: sec });
  }
  const counts = new Map<number, number>();
  for (const s of students) if (s.sectionId !== null) counts.set(s.sectionId, (counts.get(s.sectionId) ?? 0) + 1);
  const out = [...counts].map(([id, count]) => ({ id, label: byId.get(id) || "Other", count })).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  return { students, sections: out };
}
