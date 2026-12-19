import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { createSheetHistory } from "./sheet-history.ts";

// A tiny browser history: entries with state, a cursor, and popstate fired on back().
function fake() {
  const entries: unknown[] = [{ page: "/shifts" }];
  let at = 0;
  let pop: () => void = () => {};
  const win = {
    history: {
      get state() {
        return entries[at];
      },
      pushState(s: unknown) {
        entries.splice(at + 1);
        entries.push(s);
        at++;
      },
      back() {
        at--;
        queueMicrotask(pop);
      },
    },
    addEventListener(_: "popstate", f: () => void) {
      pop = f;
    },
  };
  return { win, back: () => { at--; pop(); }, get at() { return at; }, entries };
}

test("opening pushes one entry and Back closes the sheet", () => {
  const f = fake();
  const h = createSheetHistory(f.win);
  let closed = 0;
  h.open(() => closed++);
  assert.equal(f.at, 1);
  f.back();
  assert.equal(closed, 1);
  assert.equal(f.at, 0);
});

test("closing normally takes the entry off without closing twice", async () => {
  const f = fake();
  const h = createSheetHistory(f.win);
  let closed = 0;
  const release = h.open(() => closed++);
  release();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(f.at, 0);
  assert.equal(closed, 0);
  // a later real Back is not swallowed
  const r2 = h.open(() => closed++);
  f.back();
  assert.equal(closed, 1);
  r2();
  assert.equal(f.at, 0);
});

test("a sheet closed after the app navigated leaves history alone", () => {
  const f = fake();
  const h = createSheetHistory(f.win);
  const release = h.open(() => {});
  f.win.history.pushState({ page: "/hours" });
  release();
  assert.equal(f.at, 2);
});

test("Back from a page opened inside a sheet skips the sheet's leftover entry", async () => {
  const f = fake();
  const h = createSheetHistory(f.win);
  const release = h.open(() => {});
  f.win.history.pushState({ page: "/hours" });
  release();
  f.back();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(f.at, 0);
});

test("nested sheets close top first", () => {
  const f = fake();
  const h = createSheetHistory(f.win);
  const order: string[] = [];
  h.open(() => order.push("a"));
  h.open(() => order.push("b"));
  f.back();
  f.back();
  assert.deepEqual(order, ["b", "a"]);
});
