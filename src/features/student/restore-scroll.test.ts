import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { restoreScroll } from "./restore-scroll.ts";

// A scroller whose content grows one frame at a time, like a skeleton filling in.
function page(heights: number[]) {
  let top = 0;
  let frame = 0;
  const queue: (() => void)[] = [];
  const el = {
    get scrollTop() {
      return top;
    },
    set scrollTop(v: number) {
      top = Math.min(v, heights[Math.min(frame, heights.length - 1)]);
    },
  };
  const raf = (f: () => void) => queue.push(f);
  const tick = () => {
    frame++;
    queue.shift()?.();
  };
  return { el, raf, tick, queue };
}

test("restores at once when the page is already tall enough", () => {
  const p = page([800]);
  restoreScroll(p.el, 500, p.raf, () => {});
  assert.equal(p.el.scrollTop, 500);
  assert.equal(p.queue.length, 0);
});

test("keeps trying while the page fills in, then stops", () => {
  const p = page([0, 0, 200, 600]);
  restoreScroll(p.el, 500, p.raf, () => {});
  assert.equal(p.el.scrollTop, 0);
  p.tick();
  p.tick();
  assert.equal(p.el.scrollTop, 200);
  p.tick();
  assert.equal(p.el.scrollTop, 500);
  assert.equal(p.queue.length, 0);
});

test("gives up after the frame limit and can be stopped", () => {
  const p = page([0]);
  restoreScroll(p.el, 500, p.raf, () => {}, 3);
  p.tick();
  p.tick();
  p.tick();
  assert.equal(p.queue.length, 0);
  const q = page([0]);
  const stop = restoreScroll(q.el, 500, q.raf, () => {});
  stop();
  q.tick();
  assert.equal(q.queue.length, 0);
});
