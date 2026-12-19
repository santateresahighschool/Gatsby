import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { createIntentPreloader, intentEvents } from "./intent-preload.ts";

function fakeTarget() {
  const on = new Map<string, Set<() => void>>();
  return {
    addEventListener: (t: string, fn: () => void) => void (on.get(t) ?? on.set(t, new Set()).get(t)!).add(fn),
    removeEventListener: (t: string, fn: () => void) => void on.get(t)?.delete(fn),
    fire: (t: string) => [...(on.get(t) ?? [])].forEach((fn) => fn()),
    count: () => [...on.values()].reduce((n, s) => n + s.size, 0),
  };
}

test("the first pointerdown starts every waiting loader once and unhooks", () => {
  const t = fakeTarget();
  const p = createIntentPreloader(t);
  let a = 0, b = 0;
  p.add(() => a++);
  p.add(() => b++);
  assert.equal(t.count(), intentEvents.length);
  t.fire("pointerdown");
  t.fire("pointerdown");
  assert.deepEqual([a, b], [1, 1]);
  assert.equal(t.count(), 0);
  assert.equal(p.size(), 0);
});

test("a loader that already ran on idle is not started again", () => {
  const t = fakeTarget();
  const p = createIntentPreloader(t);
  let n = 0;
  const go = () => void n++;
  p.add(go);
  p.remove(go);
  t.fire("keydown");
  assert.equal(n, 0);
});

test("a loader added after the flush re-arms the listeners", () => {
  const t = fakeTarget();
  const p = createIntentPreloader(t);
  p.add(() => {});
  t.fire("touchstart");
  let n = 0;
  p.add(() => n++);
  t.fire("touchstart");
  assert.equal(n, 1);
});
