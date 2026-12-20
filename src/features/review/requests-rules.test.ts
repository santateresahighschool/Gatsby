import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { reasonError, REASON_MAX, requestOutcome, toRequestRows } from "./requests-rules.ts";

test("requests read as rows: oldest first, kind from the signup, report prefix dropped, name from either join shape", () => {
  const rows = toRequestRows([
    { id: "b", hours: "1.50", description: "This is wrong: Car wash on Sat Dec 6 - I stayed late", signup_id: "s1", created_at: "2026-12-10T10:00:00Z", people: [{ full_name: "Noah Bui" }] },
    { id: "a", hours: 2, description: "Food drive at church", signup_id: null, created_at: "2026-12-09T10:00:00Z", people: { full_name: "Zoe Alvarez" } },
    { id: "c", hours: 1, description: "Tutoring", signup_id: null, created_at: "2026-12-11T10:00:00Z", people: null },
  ]);
  assert.deepEqual(rows.map((r: { id: string }) => r.id), ["a", "b", "c"]);
  assert.deepEqual(rows[1], { id: "b", who: "Noah Bui", kind: "wrong", what: "Car wash on Sat Dec 6 - I stayed late", hours: 1.5, at: "2026-12-10T10:00:00Z" });
  assert.equal(rows[0].kind, "asked");
  assert.equal(rows[0].who, "Zoe Alvarez");
  assert.equal(rows[2].who, "A student");
});

test("a reject needs a short reason", () => {
  assert.ok(reasonError(""));
  assert.ok(reasonError("   "));
  assert.ok(reasonError(undefined));
  assert.ok(reasonError("x".repeat(REASON_MAX + 1)));
  assert.equal(reasonError("No proof from the church"), undefined);
});

test("a write's outcome: ok, already decided is ok, a known refusal in words, anything else is a retry", () => {
  assert.deepEqual(requestOutcome(), { ok: true });
  assert.deepEqual(requestOutcome("request_not_found"), { ok: true });
  assert.deepEqual(requestOutcome("not_a_teacher"), { ok: false, error: "Only admins can decide hour requests." });
  assert.deepEqual(requestOutcome("boom"), { ok: false, error: "Could not save. Try again." });
});
