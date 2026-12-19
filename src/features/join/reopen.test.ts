import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { reopenPath } from "./reopen.ts";

const home = (p: { role: string }) => (p.role === "staff" ? "/duties" : "/shifts");

test("a member who reopens the link goes straight home for their role", () => {
  assert.equal(reopenPath(true, { role: "student" }, home), "/shifts");
  assert.equal(reopenPath(true, { role: "staff" }, home), "/duties");
});

test("a new joiner, or a member with no roster row, stays on the join page", () => {
  assert.equal(reopenPath(false, { role: "student" }, home), null);
  assert.equal(reopenPath(true, null, home), null);
});
