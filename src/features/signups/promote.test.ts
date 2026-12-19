import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { moveUp, movedUpText } from "./promote.ts";

const row = (id: string, name: string, slot: "confirmed" | "waitlist", pos?: number) =>
  ({ id, slot, waitlistPosition: pos, student: { id: `s-${id}`, name } }) as never;

test("moveUp confirms only the named waitlisted rows", () => {
  const rows = [row("a", "Leo Novak", "confirmed"), row("b", "Lucas Hayes", "waitlist", 1), row("c", "Mia Wu", "waitlist", 2)];
  const out = moveUp(rows, ["b", "a"]) as { id: string; slot: string; waitlistPosition?: number }[];
  assert.deepEqual(out.map((r) => [r.id, r.slot, r.waitlistPosition]), [["a", "confirmed", undefined], ["b", "confirmed", undefined], ["c", "waitlist", 2]]);
  assert.equal(moveUp(rows, []), rows);
});

test("movedUpText names one or two students and counts more", () => {
  const rows = [row("b", "Lucas Hayes", "waitlist", 1), row("c", "Mia Wu", "waitlist", 2), row("d", "Ana Ruiz", "waitlist", 3)];
  assert.equal(movedUpText(rows, ["b"]), "Lucas Hayes moved up from the waitlist");
  assert.equal(movedUpText(rows, ["b", "c"]), "Lucas Hayes and Mia Wu moved up from the waitlist");
  assert.equal(movedUpText(rows, ["b", "c", "d"]), "3 students moved up from the waitlist");
  assert.equal(movedUpText(rows, []), null);
});
