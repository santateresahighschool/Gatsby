// The Canvas course address an admin pastes, split into the site and the course number.
export type CourseRef = { baseUrl: string; courseId: number };

export const COURSE_URL_HELP = "Paste the course address from your browser, like https://yourschool.instructure.com/courses/12345.";

import { lookup as dnsLookup } from "node:dns/promises";

// A Canvas site is a public https hostname: no IP literal, no single-label or internal name, no port or login in the address.
function publicHost(host: string): boolean {
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":")) return false;
  return !/(^|\.)(localhost|local|internal|lan|home|corp|intranet)$/.test(host) && !host.split(".").includes("");
}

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

export type CanvasCheck = ({ ok: true } & CourseRef & { courseName: string }) | { ok: false; code: CanvasCode };
export type CanvasCode = "bad_url" | "no_token" | "bad_token" | "wrong_course" | "no_permission" | "unreachable" | "not_canvas";

// One plain sentence per way this can fail, each naming what to do next.
export const CANVAS_COPY: Record<CanvasCode, string> = {
  bad_url: COURSE_URL_HELP,
  no_token: "Paste the access token Canvas showed you.",
  bad_token: "Canvas did not accept that token. Copy it again, with nothing before or after it, or generate a new one.",
  wrong_course: "Canvas has no course with that number. Open your course in Canvas and paste its address from the browser bar.",
  no_permission: "That token cannot manage grades in this course. Use a token from the teacher of the course.",
  unreachable: "Could not reach Canvas. Check the address and try again.",
  not_canvas: "That address did not answer like Canvas. Paste the course address from your browser.",
};

type CourseJson = { id?: number; name?: string; permissions?: { manage_grades?: boolean } };

// Reads one course with the token, the same call Gatsby will use for hours (ADR 0012): the token must be accepted, the
// course must exist and the token's owner must be allowed to write grades in it. Read-only; nothing is changed in Canvas.
export async function checkCanvas(courseUrl: string, token: string, fetcher: typeof fetch = fetch, resolve: Lookup = resolveAll): Promise<CanvasCheck> {
  const ref = parseCourseUrl(courseUrl);
  if (!ref) return { ok: false, code: "bad_url" };
  const bearer = token.trim();
  if (!bearer) return { ok: false, code: "no_token" };
  let res: Response;
  try {
    // A public name can still point inside a network; refuse any address that is not public before the token leaves.
    const addrs = await resolve(new URL(ref.baseUrl).hostname);
    if (!addrs.length || addrs.some((a) => privateAddress(a.address))) return { ok: false, code: "not_canvas" };
    res = await fetcher(`${ref.baseUrl}/api/v1/courses/${ref.courseId}?include[]=permissions`, {
      headers: { Authorization: `Bearer ${bearer}`, Accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { ok: false, code: "unreachable" };
  }
  if (res.status === 401) return { ok: false, code: "bad_token" };
  if (res.status === 404) return { ok: false, code: "wrong_course" };
  if (res.status === 403) return { ok: false, code: "no_permission" };
  if (!res.ok) return { ok: false, code: res.status >= 500 ? "unreachable" : "not_canvas" };
  const course = (await res.json().catch(() => null)) as CourseJson | null;
  if (!course || typeof course.id !== "number" || typeof course.name !== "string") return { ok: false, code: "not_canvas" };
  if (course.permissions?.manage_grades !== true) return { ok: false, code: "no_permission" };
  return { ok: true, ...ref, courseName: course.name };
}
