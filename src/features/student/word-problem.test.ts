import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { NO_SIGNAL, problemClass, tapProblem } from "./word-problem.ts";

test("offline and wrong taps say what to do", () => {
  assert.deepEqual(tapProblem({ ok: false, error: "offline" }), { say: NO_SIGNAL });
  assert.deepEqual(tapProblem({ ok: false, error: "wrong_word", left: 1 }), { say: "Not that one. One try left." });
  assert.deepEqual(tapProblem({ ok: false, error: "wrong_word" }), { say: "Not that one. Ask your adviser." });
  assert.deepEqual(tapProblem({ ok: false, error: "paused" }), { go: "error:paused" });
});

test("the problem line is white on the accent screen, red on light", () => {
  assert.match(problemClass("accent"), /\btext-white\b/);
  assert.doesNotMatch(problemClass("accent"), /text-bad/);
  assert.match(problemClass("light"), /\btext-bad\b/);
});
