import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { AWAY, leavesPage, onReturn } from "./offline.ts";

const here = "https://ourgatsby.com/shifts";

test("a link to another page of the app leaves the page", () => {
  assert.equal(leavesPage({ href: "/hours" }, here), true);
  assert.equal(leavesPage({ href: "https://ourgatsby.com/shifts?open=abc" }, here), true);
  assert.equal(leavesPage({ href: "https://ourgatsby.com/check-in" }, here), true);
});

test("hash links, same page, downloads, other sites and junk never count", () => {
  assert.equal(leavesPage({ href: "#top" }, here), false);
  assert.equal(leavesPage({ href: "/shifts" }, here), false);
  assert.equal(leavesPage({ href: "/file.ics", download: true }, here), false);
  assert.equal(leavesPage({ href: "https://example.com/x" }, here), false);
  assert.equal(leavesPage({ href: "mailto:a@b.c" }, here), false);
  assert.equal(leavesPage({ href: "http://[" }, here), false);
});

test("returning refreshes after a minute away, waits with no network, and leaves a short trip alone", () => {
  assert.equal(onReturn({ leftAt: 1000, now: 1000 + AWAY + 1, online: true }), "refresh");
  assert.equal(onReturn({ leftAt: 1000, now: 1000 + AWAY + 1, online: false }), "wait");
  assert.equal(onReturn({ leftAt: 1000, now: 1000 + AWAY, online: true }), "none");
  assert.equal(onReturn({ leftAt: 0, now: 99999999, online: true }), "none");
});
