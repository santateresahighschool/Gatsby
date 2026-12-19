import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { addedLabel, seats } from "./capacity.ts";

test("a shift with room shows filled over capacity, a full one says Full", () => {
  assert.equal(seats({ filled: 10, capacity: 15 }), "10/15");
  assert.equal(seats({ filled: 6, capacity: 6 }), "Full");
  assert.equal(seats({ filled: 6, capacity: 6, waitlist: 3 }), "Full, 3 waiting");
  assert.equal(seats({ filled: 4, capacity: 0 }), "4");
});

test("the add toast names the waitlist only when someone landed there", () => {
  assert.equal(addedLabel(["Maya", "Leo", "Ana"], "Rally", 0), "Added 3 students to Rally");
  assert.equal(addedLabel(["Maya", "Leo", "Ana"], "Rally", 1), "Added 3 students to Rally, 1 on the waitlist (full)");
  assert.equal(addedLabel(["Maya", "Leo", "Ana"], "Rally", 3), "Added 3 students to Rally, all on the waitlist (full)");
  assert.equal(addedLabel(["Maya"], "Rally", 1), "Added Maya to Rally, on the waitlist (full)");
});
