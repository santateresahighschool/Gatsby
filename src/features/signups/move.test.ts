import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { movedLabel, sibling } from "./move.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { UUID } from "./words.ts";

test("the remove half of a move gets a stable, different, valid request id", () => {
  const id = "f3b1c2d4-1111-4222-8333-444455556666";
  assert.equal(sibling(id), "03b1c2d4-1111-4222-8333-444455556666");
  assert.equal(sibling(id), sibling(id));
  assert.notEqual(sibling(id), id);
  assert.ok(UUID.test(sibling(id)));
});

test("the move toast names one student or counts several", () => {
  assert.equal(movedLabel(["Maya Lin"], "Bake sale"), "Moved Maya Lin to Bake sale");
  assert.equal(movedLabel(["A", "B"], "Bake sale"), "Moved 2 students to Bake sale");
});
