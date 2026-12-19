import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { tally } from "./tally.ts";

test("tally lists only the answers somebody gave, yes first", () => {
  const rows = [{ answer: "pending" }, { answer: "yes" }, { answer: "yes" }, { answer: "maybe" }, { answer: "pending" }] as const;
  assert.equal(tally([...rows]), "2 yes, 1 maybe, 2 waiting");
  assert.equal(tally([]), "");
  assert.equal(tally([{ answer: "no" }]), "1 no");
});
