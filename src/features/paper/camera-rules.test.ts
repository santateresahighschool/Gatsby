import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { refusedOutright } from "./camera-rules.ts";

test("an instant refusal is a hard block", () => assert.equal(refusedOutright(20, undefined), true));
test("a denied permission is a hard block however long it took", () => assert.equal(refusedOutright(3000, "denied"), true));
test("a slow refusal while still promptable asks again next tap", () => assert.equal(refusedOutright(3000, "prompt"), false));
