import assert from "node:assert/strict";
import test from "node:test";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { createGuard } from "./ops-alert.ts";

test("one mail per fingerprint per hour, then a digest of what was held", () => {
  let t = 0;
  const { admit } = createGuard(() => t);
  assert.deepEqual(admit("a"), { send: true, held: 0 });
  assert.deepEqual(admit("a"), { send: false });
  assert.deepEqual(admit("a"), { send: false });
  assert.deepEqual(admit("b"), { send: true, held: 0 });
  t = 3_600_001;
  assert.deepEqual(admit("a"), { send: true, held: 2 });
});

test("a flood of different errors is capped at twenty mails an hour", () => {
  let t = 0;
  const { admit } = createGuard(() => t);
  let sent = 0;
  for (let i = 0; i < 50; i++) if (admit(`e${i}`).send) sent += 1;
  assert.equal(sent, 20);
  t = 3_600_001;
  assert.equal(admit("fresh").send, true);
});

test("a mail that failed to send frees its slot and keeps its held count", () => {
  const { admit, release } = createGuard(() => 0);
  assert.deepEqual(admit("a"), { send: true, held: 0 });
  release("a", 0);
  assert.deepEqual(admit("a"), { send: true, held: 0 });
});
