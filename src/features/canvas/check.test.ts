import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { CANVAS_COPY, checkCanvas as check, parseCourseUrl, privateAddress } from "./check.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { openToken, sealToken } from "./seal.ts";

const url = "https://school.instructure.com/courses/42/assignments";
const publicDns = async () => [{ address: "203.0.113.9" }];
const checkCanvas = (u: string, t: string, f?: typeof fetch) => check(u, t, f, publicDns);
// Answers the course read with course and the permissions read with perms, the two calls a check makes.
const canvas = (course: unknown, perms: unknown = { manage_grades: true }, permsStatus = 200) =>
  (async (u: string) => (u.includes("/permissions?") ? new Response(JSON.stringify(perms), { status: permsStatus }) : new Response(JSON.stringify(course)))) as unknown as typeof fetch;
const reply = (status: number, body?: unknown) => (async () => new Response(body === undefined ? null : JSON.stringify(body), { status })) as typeof fetch;

test("a course address gives the site and the course number", () => {
  assert.deepEqual(parseCourseUrl(` ${url} `), { baseUrl: "https://school.instructure.com", courseId: 42 });
  assert.deepEqual(parseCourseUrl("https://canvas.school.edu/courses/7"), { baseUrl: "https://canvas.school.edu", courseId: 7 });
});

test("only public https Canvas addresses with a course number are accepted", () => {
  for (const bad of ["", "school.instructure.com/courses/1", "http://school.instructure.com/courses/1", "https://school.instructure.com/", "https://localhost/courses/1", "https://127.0.0.1/courses/1", "https://intranet/courses/1", "https://a.internal/courses/1", "https://localhost./courses/1", "https://x.internal./courses/1", "https://a..b.com/courses/1", "https://u:p@school.instructure.com/courses/1", "https://school.instructure.com:8443/courses/1"]) {
    assert.equal(parseCourseUrl(bad), null, bad);
  }
});

test("each failure has its own code", async () => {
  assert.equal((await checkCanvas("nope", "t", reply(200))).ok, false);
  assert.deepEqual(await checkCanvas(url, "  ", reply(200)), { ok: false, code: "no_token" });
  assert.deepEqual(await checkCanvas(url, "t", reply(401)), { ok: false, code: "bad_token" });
  assert.deepEqual(await checkCanvas(url, "t", reply(404)), { ok: false, code: "wrong_course" });
  assert.deepEqual(await checkCanvas(url, "t", reply(403)), { ok: false, code: "no_permission" });
  assert.deepEqual(await checkCanvas(url, "t", canvas({ id: 42, name: "ASB" }, { manage_grades: false })), { ok: false, code: "no_permission" });
  assert.deepEqual(await checkCanvas(url, "t", canvas({ id: 42, name: "x" }, {}) /* permission not reported */), { ok: false, code: "no_permission" });
  assert.deepEqual(await checkCanvas(url, "t", canvas({ id: 42, name: "x" }, {}, 401)), { ok: false, code: "no_permission" });
  assert.deepEqual(await checkCanvas(url, "t", canvas({ id: 42, name: "x" }, {}, 429)), { ok: false, code: "busy" });
  assert.deepEqual(await checkCanvas(url, "t", reply(200, { hello: "world" })), { ok: false, code: "not_canvas" });
  assert.deepEqual(await checkCanvas(url, "t", reply(302)), { ok: false, code: "not_canvas" });
  assert.deepEqual(await checkCanvas(url, "t", reply(503)), { ok: false, code: "unreachable" });
  assert.deepEqual(await checkCanvas(url, "t", (async () => { throw new Error("down"); }) as typeof fetch), { ok: false, code: "unreachable" });
});

test("a stranger's problems each get their own calm code", async () => {
  // wrong course address: a Canvas site with no course number, then something that is not a Canvas address at all
  assert.deepEqual(await checkCanvas("https://school.instructure.com/", "t", reply(200)), { ok: false, code: "no_course" });
  assert.deepEqual(await checkCanvas("https://school.instructure.com/profile/settings", "t", reply(200)), { ok: false, code: "no_course" });
  assert.deepEqual(await checkCanvas("http://school.instructure.com/courses/1", "t", reply(200)), { ok: false, code: "bad_url" });
  assert.deepEqual(await checkCanvas("not a link", "t", reply(200)), { ok: false, code: "bad_url" });
  // wrong token versus a token that is known but cannot see the course (Canvas answers both with 401)
  const body401 = (message: string) => reply(401, { errors: [{ message }] });
  assert.deepEqual(await checkCanvas(url, "t", body401("Invalid access token.")), { ok: false, code: "bad_token" });
  assert.deepEqual(await checkCanvas(url, "t", body401("user not authorized to perform that action")), { ok: false, code: "no_permission" });
  // a district that turned tokens off, or expired the token: Canvas gives no 401 body we can rely on, so it reads as a refused token
  assert.deepEqual(await checkCanvas(url, "t", reply(401)), { ok: false, code: "bad_token" });
  // the network gives up (the eight-second timeout) versus a plain outage versus Canvas throttling
  const timeout = (async () => { throw new DOMException("The operation timed out.", "TimeoutError"); }) as typeof fetch;
  assert.deepEqual(await checkCanvas(url, "t", timeout), { ok: false, code: "timeout" });
  // a timeout while reading the answer is still a timeout, not a refused token
  const slowBody = (async () => ({ status: 401, ok: false, text: async () => { throw new DOMException("t", "TimeoutError"); } })) as unknown as typeof fetch;
  assert.deepEqual(await checkCanvas(url, "t", slowBody), { ok: false, code: "timeout" });
  assert.deepEqual(await checkCanvas(url, "t", reply(429)), { ok: false, code: "busy" });
  assert.deepEqual(await checkCanvas(url, "t", (async () => new Response("403 Forbidden (Rate Limit Exceeded)", { status: 403 })) as typeof fetch), { ok: false, code: "busy" });
  for (const code of Object.keys(CANVAS_COPY)) assert.match(CANVAS_COPY[code as keyof typeof CANVAS_COPY], /\.$/);
});

test("the course comes back with Canvas's own student count, or none when Canvas hides it", async () => {
  const withCount = canvas({ id: 42, name: "ASB", total_students: 96 });
  assert.deepEqual(await checkCanvas(url, "t", withCount), { ok: true, baseUrl: "https://school.instructure.com", courseId: 42, courseName: "ASB", students: 96 });
  const without = await checkCanvas(url, "t", canvas({ id: 42, name: "ASB" }));
  assert.equal(without.ok && without.students, null);
});

test("the check reads the course with its student count, then asks Canvas's permissions endpoint for manage_grades", async () => {
  const seen: string[] = [];
  const route = canvas({ id: 42, name: "ASB" });
  const fetcher = (async (u: string, i: RequestInit) => (seen.push(u), route(u, i))) as unknown as typeof fetch;
  await checkCanvas(url, "t", fetcher);
  assert.deepEqual(seen, ["https://school.instructure.com/api/v1/courses/42?include[]=total_students", "https://school.instructure.com/api/v1/courses/42/permissions?permissions[]=manage_grades"]);
});

test("a real teacher whose course read reports only discussion rights still connects", async () => {
  const real = canvas({ id: 42, name: "ASB & LEADERSHIP", total_students: 96, permissions: { create_discussion_topic: true, create_announcement: true } });
  assert.equal((await checkCanvas(url, "t", real)).ok, true);
});

test("a good token returns the course and goes out only as a bearer header", async () => {
  let seen: RequestInit | undefined;
  const fetcher = (async (_u: string, init: RequestInit) => ((seen = init), new Response(JSON.stringify(_u.includes("/permissions?") ? { manage_grades: true } : { id: 42, name: "ASB and Leadership" })))) as unknown as typeof fetch;
  assert.deepEqual(await checkCanvas(url, " tok ", fetcher), { ok: true, baseUrl: "https://school.instructure.com", courseId: 42, courseName: "ASB and Leadership", students: null });
  assert.equal((seen?.headers as Record<string, string>).Authorization, "Bearer tok");
  assert.equal(seen?.redirect, "manual");
});

test("a sealed token opens only with the same secret", () => {
  const sealed = sealToken("7~abcDEF", "secret-one");
  assert.ok(!sealed.includes("abcDEF"));
  assert.equal(openToken(sealed, "secret-one"), "7~abcDEF");
  assert.throws(() => openToken(sealed, "secret-two"));
  assert.notEqual(sealToken("7~abcDEF", "secret-one"), sealed);
});

test("a public name that resolves inside a network is refused before any request", async () => {
  let called = false;
  const fetcher = (async () => ((called = true), new Response("{}"))) as unknown as typeof fetch;
  for (const address of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "172.20.0.1", "192.168.1.1", "100.64.0.1", "::1", "fd00::1", "::ffff:10.0.0.1"]) {
    assert.equal(privateAddress(address), true, address);
    assert.deepEqual(await check(url, "t", fetcher, async () => [{ address }]), { ok: false, code: "not_canvas" });
  }
  assert.equal(called, false);
  assert.equal(privateAddress("203.0.113.9"), false);
});
