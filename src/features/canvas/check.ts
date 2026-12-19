// The Canvas course address an admin pastes, split into the site and the course number.
export type CourseRef = { baseUrl: string; courseId: number };

export const COURSE_URL_HELP = "Paste the course address from your browser, like https://yourschool.instructure.com/courses/12345.";

import { lookup as dnsLookup } from "node:dns/promises";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { publicHost } from "./links.ts";

// Loopback, private, link-local, CGNAT and unspecified addresses, v4 and v6 (including v4-mapped).
export function privateAddress(addr: string): boolean {
  const a = addr.toLowerCase().replace(/^::ffff:/, "");
  if (a.includes(":")) return a === "::" || a === "::1" || /^f[cd]/.test(a) || /^fe[89ab]/.test(a);
  const [x, y] = a.split(".").map(Number);
  return x === 0 || x === 10 || x === 127 || (x === 100 && y >= 64 && y <= 127) || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168);
}

type Lookup = (host: string) => Promise<{ address: string }[]>;
const resolveAll: Lookup = (host) => dnsLookup(host, { all: true });

export function parseCourseUrl(raw: string): CourseRef | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const hostname = url.hostname.replace(/\.+$/, "");
  const id = url.pathname.match(/\/courses\/(\d{1,15})(?:\/|$)/)?.[1];
  if (url.protocol !== "https:" || url.port || url.username || !publicHost(hostname) || !id) return null;
  return { baseUrl: `https://${hostname}`, courseId: Number(id) };
}

// students is Canvas's own count for the course, or null when Canvas does not report one to this token.
export type CanvasCheck = ({ ok: true } & CourseRef & { courseName: string; students: number | null }) | { ok: false; code: CanvasCode };
export type CanvasCode = "bad_url" | "no_course" | "no_token" | "bad_token" | "wrong_course" | "no_permission" | "unreachable" | "timeout" | "busy" | "not_canvas";

// One plain sentence per way this can fail, each naming what to do next.
export const CANVAS_COPY: Record<CanvasCode, string> = {
  bad_url: COURSE_URL_HELP,
  no_course: "That address has no course number in it. Open your course in Canvas, then copy the address from the browser bar.",
  no_token: "Paste the access token Canvas showed you.",
  bad_token: "Canvas did not accept that token. Copy it again with nothing before or after it, or generate a new one. If a fresh token is refused too, your district may have turned tokens off.",
  wrong_course: "Canvas has no course with that number. Open your course in Canvas and paste its address from the browser bar.",
  no_permission: "That token works, but it cannot manage grades in this course. Make the token while signed in as the teacher of the course.",
  unreachable: "Could not reach Canvas. Check the address and try again.",
  timeout: "Canvas took too long to answer. Your token is fine to reuse, so try again in a minute.",
  busy: "Canvas asked us to slow down. Wait a minute and try again.",
  not_canvas: "That address did not answer like Canvas. Paste the course address from your browser.",
};

type CourseJson = { id?: number; name?: string; total_students?: number };

// A course address that is a real Canvas site but names no course (the dashboard, a profile page) gets its own sentence.
function urlProblem(raw: string): CanvasCode {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" && !u.port && !u.username && publicHost(u.hostname.replace(/\.+$/, "")) ? "no_course" : "bad_url";
  } catch {
    return "bad_url";
  }
}

// A body that cannot be read is treated as empty, except a timeout, which must still read as a timeout.
const keepTimeout = (e: unknown) => {
  if ((e as Error)?.name === "TimeoutError") throw e;
  return null;
};

// Canvas answers 401 both for a token it does not know and for a known token that may not see this course.
async function unauthorized(res: Response): Promise<CanvasCode> {
  const body = (await res.text().catch(keepTimeout)) ?? "";
  return /not authorized/i.test(body) && !/invalid access token/i.test(body) ? "no_permission" : "bad_token";
}

// Reads one course with the token, the same call Gatsby will use for hours (ADR 0012): the token must be accepted, the
// course must exist and the token's owner must be allowed to write grades in it. Read-only; nothing is changed in Canvas.
// The grade check asks the course permissions endpoint, because the course read's include[]=permissions only reports
// discussion and announcement rights and never manage_grades, which turned every real teacher away.
export async function checkCanvas(courseUrl: string, token: string, fetcher: typeof fetch = fetch, resolve: Lookup = resolveAll): Promise<CanvasCheck> {
  const ref = parseCourseUrl(courseUrl);
  if (!ref) return { ok: false, code: urlProblem(courseUrl) };
  const bearer = token.trim();
  if (!bearer) return { ok: false, code: "no_token" };
  let res: Response;
  try {
    // A public name can still point inside a network; refuse any address that is not public before the token leaves.
    const addrs = await resolve(new URL(ref.baseUrl).hostname);
    if (!addrs.length || addrs.some((a) => privateAddress(a.address))) return { ok: false, code: "not_canvas" };
    res = await get(fetcher, `${ref.baseUrl}/api/v1/courses/${ref.courseId}?include[]=total_students`, bearer);
  } catch (e) {
    return { ok: false, code: (e as Error)?.name === "TimeoutError" ? "timeout" : "unreachable" };
  }
  try {
    const course = await judge(res, ref);
    if (!course.ok) return course;
    const perms = await get(fetcher, `${ref.baseUrl}/api/v1/courses/${ref.courseId}/permissions?permissions[]=manage_grades`, bearer);
    if (!perms.ok) return { ok: false, code: perms.status === 429 ? "busy" : perms.status >= 500 ? "unreachable" : "no_permission" };
    const granted = ((await perms.json().catch(keepTimeout)) as { manage_grades?: boolean } | null)?.manage_grades === true;
    return granted ? course : { ok: false, code: "no_permission" };
  } catch (e) {
    return { ok: false, code: (e as Error)?.name === "TimeoutError" ? "timeout" : "unreachable" };
  }
}

const get = (fetcher: typeof fetch, url: string, bearer: string) =>
  fetcher(url, { headers: { Authorization: `Bearer ${bearer}`, Accept: "application/json" }, redirect: "manual", signal: AbortSignal.timeout(8000) });

async function judge(res: Response, ref: CourseRef): Promise<CanvasCheck> {
  if (res.status === 401) return { ok: false, code: await unauthorized(res) };
  if (res.status === 404) return { ok: false, code: "wrong_course" };
  if (res.status === 429) return { ok: false, code: "busy" };
  if (res.status === 403) return { ok: false, code: /rate limit/i.test((await res.text().catch(keepTimeout)) ?? "") ? "busy" : "no_permission" };
  if (!res.ok) return { ok: false, code: res.status >= 500 ? "unreachable" : "not_canvas" };
  const course = (await res.json().catch(keepTimeout)) as CourseJson | null;
  if (!course || typeof course.id !== "number" || typeof course.name !== "string") return { ok: false, code: "not_canvas" };
  return { ok: true, ...ref, courseName: course.name, students: typeof course.total_students === "number" ? course.total_students : null };
}
