import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { checkCanvas as check, parseCourseUrl, privateAddress } from "./check.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { openToken, sealToken } from "./seal.ts";

const url = "https://school.instructure.com/courses/42/assignments";
const publicDns = async () => [{ address: "203.0.113.9" }];
const checkCanvas = (u: string, t: string, f?: typeof fetch) => check(u, t, f, publicDns);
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
  assert.deepEqual(await checkCanvas(url, "t", reply(200, { id: 42, name: "ASB", permissions: { manage_grades: false } })), { ok: false, code: "no_permission" });
  assert.deepEqual(await checkCanvas(url, "t", reply(200, { id: 42, name: "x" }) /* no permissions */ ), { ok: false, code: "no_permission" });
  assert.deepEqual(await checkCanvas(url, "t", reply(200, { hello: "world" })), { ok: false, code: "not_canvas" });
  assert.deepEqual(await checkCanvas(url, "t", reply(302)), { ok: false, code: "not_canvas" });
  assert.deepEqual(await checkCanvas(url, "t", reply(503)), { ok: false, code: "unreachable" });
  assert.deepEqual(await checkCanvas(url, "t", (async () => { throw new Error("down"); }) as typeof fetch), { ok: false, code: "unreachable" });
});

test("a good token returns the course and goes out only as a bearer header", async () => {
  let seen: RequestInit | undefined;
  const fetcher = (async (_u: string, init: RequestInit) => ((seen = init), new Response(JSON.stringify({ id: 42, name: "ASB and Leadership", permissions: { manage_grades: true } })))) as unknown as typeof fetch;
  assert.deepEqual(await checkCanvas(url, " tok ", fetcher), { ok: true, baseUrl: "https://school.instructure.com", courseId: 42, courseName: "ASB and Leadership" });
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
