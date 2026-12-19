import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { parseAnswer } from "./answer.ts";

test("yes, no and maybe read from the first word", () => {
  for (const t of ["Yes", "yes!!", "Y", "yeah I can", "Sure", "ok", " YES. "]) assert.equal(parseAnswer(t), "yes", t);
  for (const t of ["No", "no thanks", "N", "nope", "Can't", "I cant make it", "cannot", "sorry"]) assert.equal(parseAnswer(t), "no", t);
  for (const t of ["Maybe", "maybe later", "not sure", "idk", "M", "possibly"]) assert.equal(parseAnswer(t), "maybe", t);
});

test("anything else is not an answer", () => {
  for (const t of ["", "   ", "what time?", "who is this", "4:30pm", "stopping by"]) assert.equal(parseAnswer(t), null, t);
});
