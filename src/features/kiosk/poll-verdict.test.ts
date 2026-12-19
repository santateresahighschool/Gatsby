import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { pollVerdict } from "./poll-verdict.ts";

const r = (status: number, contentType: string | null = "application/json", redirected = false) => ({ status, ok: status >= 200 && status < 300, redirected, contentType });

test("a good json answer is ok", () => assert.equal(pollVerdict(r(200)), "ok"));
test("only a sign-out reloads the page", () => {
  assert.equal(pollVerdict(r(401)), "reload");
  assert.equal(pollVerdict(r(200, "text/html", true)), "reload");
});
test("a proxy's 502 or 504 HTML page never reloads the tablet", () => {
  assert.equal(pollVerdict(r(502, "text/html")), "fail");
  assert.equal(pollVerdict(r(504, "text/html")), "fail");
  assert.equal(pollVerdict(r(500)), "fail");
});
test("a 200 HTML page, such as a wifi login, is a failed poll and not a reload", () => assert.equal(pollVerdict(r(200, "text/html")), "fail"));
test("a missing shift is gone", () => assert.equal(pollVerdict(r(404)), "gone"));
