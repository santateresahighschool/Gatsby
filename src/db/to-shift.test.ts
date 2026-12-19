import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { shiftFacts } from "./to-shift.ts";

const row = { location: null, cancelled_at: null, events: { location: "Gym" } } as never;

test("a shift shows the event room until the adviser edits that shift's room", () => {
  assert.equal(shiftFacts(row).location, "Gym");
  assert.equal(shiftFacts({ ...(row as object), location: "" } as never).location, "Gym");
  assert.equal(shiftFacts({ ...(row as object), location: "Cafeteria" } as never).location, "Cafeteria");
});

test("a cancelled shift is marked and an ordinary one carries no flag", () => {
  assert.equal(shiftFacts({ ...(row as object), cancelled_at: "2027-01-30T00:00:00Z" } as never).cancelled, true);
  assert.equal("cancelled" in shiftFacts(row), false);
});
