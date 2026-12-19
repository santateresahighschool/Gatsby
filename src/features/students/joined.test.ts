import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { notJoined, notJoinedCount } from "./joined.ts";

test("only a row known to have no login counts as not joined", () => {
  assert.equal(notJoined({ joined: false }), true);
  assert.equal(notJoined({ joined: true }), false);
  assert.equal(notJoined({}), false);
  assert.equal(notJoinedCount([{ joined: false }, { joined: true }, {}, { joined: false }]), 2);
});
