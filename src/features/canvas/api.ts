import "server-only";
import { lookup as dnsLookup } from "node:dns/promises";
import { getSealedCanvas } from "@/db/school-canvas";
import { privateAddress } from "./check";
import { pullStudents, type CanvasSection, type CanvasUser } from "./roster";
import { openToken } from "./seal";

// The one place Gatsby reads from Canvas with a school's saved token (ADR 0078). The token is opened here, held for the
// length of one request and never returned, logged or sent to a browser. Every call is read-only.

export type CanvasRead = { ok: true; data: unknown[] } | { ok: false; error: string };
const FAIL = (error: string) => ({ ok: false as const, error });
const PAGES = 40;

// Follows Canvas's Link header, but only to the same host, and re-checks the address on every request.
async function readAll(base: string, token: string, path: string): Promise<CanvasRead> {
  const host = new URL(base).hostname;
  let next: string | null = `${base}${path}`;
  const out: unknown[] = [];
  try {
    for (let i = 0; next && i < PAGES; i++) {
      const addrs = await dnsLookup(host, { all: true });
      if (!addrs.length || addrs.some((a) => privateAddress(a.address))) return FAIL("That address did not answer like Canvas.");
      const res: Response = await fetch(next, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, redirect: "manual", signal: AbortSignal.timeout(8000) });
      if (res.status === 401) return FAIL("Canvas no longer accepts the saved token. Reconnect Canvas from Settings.");
      if (res.status === 403 || res.status === 429) return FAIL("Canvas asked us to slow down or refused the request. Try again in a minute.");
      if (!res.ok) return FAIL("Canvas could not be read right now. Try again.");
      const page: unknown = await res.json();
      if (!Array.isArray(page)) return FAIL("Canvas answered in a shape we do not know. Try again.");
      out.push(...page);
      const link: string | undefined = res.headers.get("link")?.split(",").find((l) => /rel="next"/.test(l));
      const url: string | undefined = link?.match(/<([^>]+)>/)?.[1];
      next = url && new URL(url).origin === base ? url : null;
    }
    return { ok: true, data: out };
  } catch {
    return FAIL("Could not reach Canvas. Try again.");
  }
}

// Reads the course of this school's saved connection, or says there is none.
async function withCourse<T>(schoolId: string, run: (base: string, course: number, token: string) => Promise<T>): Promise<T | { ok: false; error: string }> {
  const c = await getSealedCanvas(schoolId);
  if (!c) return FAIL("Connect Canvas first, from Settings.");
  let token: string;
  try {
    token = openToken(c.sealed, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  } catch {
    return FAIL("The saved Canvas connection is unreadable. Reconnect Canvas from Settings.");
  }
  return run(c.baseUrl, c.courseId, token);
}

// The course's active students and sections, as roster rows with a period. Nothing is stored.
export async function pullCanvasRoster(schoolId: string) {
  return withCourse(schoolId, async (base, course, token) => {
    const [users, sections] = await Promise.all([
      readAll(base, token, `/api/v1/courses/${course}/users?enrollment_type[]=student&enrollment_state[]=active&include[]=email&include[]=enrollments&per_page=100`),
      readAll(base, token, `/api/v1/courses/${course}/sections?per_page=100`),
    ]);
    if (!users.ok) return users;
    return { ok: true as const, ...pullStudents(users.data as CanvasUser[], sections.ok ? (sections.data as CanvasSection[]) : []) };
  });
}

export type CanvasAssignment = { id: number; name: string; points: number | null };

// The course's assignments, for the holder to pick where grades go. Only what the picker shows.
export async function listCanvasAssignments(schoolId: string) {
  return withCourse(schoolId, async (base, course, token) => {
    const r = await readAll(base, token, `/api/v1/courses/${course}/assignments?per_page=100`);
    if (!r.ok) return r;
    const list = (r.data as { id?: number; name?: string; points_possible?: number | null }[])
      .filter((a): a is { id: number; name: string; points_possible?: number | null } => typeof a.id === "number" && typeof a.name === "string")
      .map((a) => ({ id: a.id, name: a.name, points: typeof a.points_possible === "number" ? a.points_possible : null }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    return { ok: true as const, assignments: list as CanvasAssignment[] };
  });
}
