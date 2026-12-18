import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { getSync, getToasts, pause, resetForTests, redo, resume, toast, undo, write, type Commit, type Result } from "./write.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { gate } from "./gate.ts";

// A fake browser: an event target for online/offline and a switchable navigator.onLine.
let isOnline = true;
const win = new EventTarget();
Object.defineProperty(globalThis, "window", { value: win, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: { get onLine() { return isOnline; } }, configurable: true });
const goOffline = () => {
  isOnline = false;
  win.dispatchEvent(new Event("offline"));
};
const goOnline = () => {
  isOnline = true;
  win.dispatchEvent(new Event("online"));
};

const ok: Commit = async () => ({ ok: true });
const no = (error: string): Commit => async () => ({ ok: false, error });
const later = (ms: number, r: Result = { ok: true }): Commit => () => new Promise((res) => setTimeout(() => res(r), ms));
const tick = () => new Promise<void>((r) => setImmediate(r));
const texts = () => getToasts().map((t: { text: string }) => t.text);

// A row whose `present` flag is the local state an action changes.
function row() {
  const state = { present: false };
  const mark = (to: boolean, commit: Commit = ok, undoCommit: Commit = ok, key?: string) =>
    write({ label: `Marked ${to ? "present" : "absent"}`, fail: "Could not mark", key, apply: () => (state.present = to), revert: () => (state.present = !to), commit, undoCommit });
  return { state, mark };
}

beforeEach(() => {
  mock.timers.reset();
  resetForTests();
  isOnline = true;
});

test("a success toast with Undo lasts 6s", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const r = row();
  await r.mark(true);
  assert.equal(r.state.present, true);
  const [t] = getToasts();
  assert.equal(t.text, "Marked present");
  assert.equal(t.action?.label, "Undo");
  mock.timers.tick(5999);
  assert.equal(getToasts().length, 1);
  mock.timers.tick(1);
  assert.equal(getToasts().length, 0);
});

test("hover pauses a toast and leaving resumes the time it had left", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const id = toast("Saved", () => {});
  mock.timers.tick(5000);
  pause(id);
  mock.timers.tick(60000);
  assert.equal(getToasts().length, 1);
  resume(id);
  mock.timers.tick(999);
  assert.equal(getToasts().length, 1);
  mock.timers.tick(1);
  assert.equal(getToasts().length, 0);
});

test("at most three toasts, newest last", () => {
  ["a", "b", "c", "d"].forEach((x) => toast(x));
  assert.deepEqual(texts(), ["b", "c", "d"]);
});

test("a failure reverts, shows the reason with Retry, and Retry re-applies", async () => {
  const r = row();
  let calls = 0;
  const flaky: Commit = async () => (++calls === 1 ? { ok: false, error: "The shift is locked." } : { ok: true });
  const saved = await r.mark(true, flaky);
  assert.equal(saved, false);
  assert.equal(r.state.present, false);
  const err = getToasts().find((t: { tone: string }) => t.tone === "error")!;
  assert.equal(err.text, "Could not mark. The shift is locked.");
  assert.equal(err.action!.label, "Retry");
  assert.ok(!texts().includes("Marked present"), "the done toast goes away when the write fails");
  err.action!.run();
  assert.equal(r.state.present, true);
  await tick();
  assert.equal(r.state.present, true);
  assert.equal(calls, 2);
});

test("a thrown commit counts as a failure while online", async () => {
  const r = row();
  await r.mark(true, async () => {
    throw new Error("500");
  });
  assert.equal(r.state.present, false);
  assert.match(texts().at(-1)!, /Something went wrong/);
});

test("errors live 10s", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  toast.error("Could not save. Nope.");
  mock.timers.tick(9999);
  assert.equal(getToasts().length, 1);
  mock.timers.tick(1);
  assert.equal(getToasts().length, 0);
});

test("undo reverts locally then commits the undo; redo re-applies and commits", async () => {
  const r = row();
  const log: string[] = [];
  await r.mark(true, async () => (log.push("commit"), { ok: true }), async () => (log.push("undo"), { ok: true }));
  assert.equal(await undo(), true);
  assert.equal(r.state.present, false);
  assert.ok(texts().includes("Undid: Marked present"));
  assert.equal(await redo(), true);
  assert.equal(r.state.present, true);
  assert.deepEqual(log, ["commit", "undo", "commit"]);
});

test("undo walks back across writes in order, and says so when there is nothing left", async () => {
  const a = row();
  const b = row();
  await a.mark(true);
  await b.mark(true);
  await undo();
  assert.deepEqual([a.state.present, b.state.present], [true, false]);
  await undo();
  assert.deepEqual([a.state.present, b.state.present], [false, false]);
  assert.equal(await undo(), false);
  assert.equal(texts().at(-1), "Nothing to undo");
});

test("a failed undo re-applies and offers Retry", async () => {
  const r = row();
  await r.mark(true, ok, no("Network"));
  assert.equal(await undo(), false);
  assert.equal(r.state.present, true);
  assert.equal(texts().at(-1), "Could not undo. Network");
});

test("the toast's Undo and the keyboard undo are the same entry", async () => {
  const r = row();
  await r.mark(true);
  getToasts()[0].action!.run();
  await tick();
  assert.equal(r.state.present, false);
  assert.equal(await undo(), false, "the stack is empty after the toast's Undo");
});

test("old toast(text, undo) callers land on the global stack", async () => {
  let undone = 0;
  toast("Removed Maya", () => undone++);
  await undo();
  assert.equal(undone, 1);
});

test("an old toast with a redo callback redoes; without one there is nothing to redo", async () => {
  const log: string[] = [];
  toast("Marked Maya present", () => log.push("undo"), () => log.push("redo"));
  await undo();
  assert.equal(await redo(), true);
  assert.ok(texts().includes("Redid: Marked Maya present"));
  await undo();
  assert.deepEqual(log, ["undo", "redo", "undo"]);
  toast("Removed Maya", () => log.push("undo2"));
  await undo();
  assert.equal(await redo(), false);
});

test("a write without undoCommit saves but offers no Undo", async () => {
  let n = 0;
  await write({ label: "Sent", apply: () => n++, revert: () => n--, commit: ok });
  assert.equal(n, 1);
  assert.equal(getToasts()[0].action, undefined);
  assert.equal(await undo(), false);
});

test("writes to one key revert to the last confirmed value, not a stale step", async () => {
  let value = "a";
  const set = (to: string, commit: Commit) => {
    const from = value;
    return write({ label: `Set ${to}`, key: "row", apply: () => (value = to), revert: () => (value = from), commit, undoCommit: ok });
  };
  const p1 = set("b", later(10));
  const p2 = set("c", later(20, { ok: false, error: "Nope" }));
  await Promise.all([p1, p2]);
  assert.equal(value, "b", "b was confirmed, c failed, so the row lands on b");
});

test("offline: writes apply, queue, and flush in order on reconnect", async () => {
  const sent: string[] = [];
  const state: string[] = [];
  const add = (x: string, commit: Commit = async () => (sent.push(x), { ok: true })) =>
    write({ label: `Add ${x}`, apply: () => state.push(x), revert: () => state.splice(state.indexOf(x), 1), commit, undoCommit: ok });
  goOffline();
  const all = [add("1"), add("2"), add("3", async () => (sent.push("3"), { ok: false, error: "Full" }))];
  await tick();
  assert.deepEqual(state, ["1", "2", "3"]);
  assert.deepEqual(sent, []);
  assert.deepEqual(getSync(), { pending: 0, queued: 3, offline: true });
  goOnline();
  const results = await Promise.all(all);
  assert.deepEqual(sent, ["1", "2", "3"]);
  assert.deepEqual(results, [true, true, false]);
  assert.deepEqual(state, ["1", "2"], "the failed one reverts after reconnect");
  assert.deepEqual(getSync(), { pending: 0, queued: 0, offline: false });
});

test("a commit that throws because the network dropped waits for the reconnect", async () => {
  const r = row();
  let calls = 0;
  const p = r.mark(true, async () => {
    if (++calls === 1) {
      isOnline = false;
      throw new TypeError("Failed to fetch");
    }
    return { ok: true };
  });
  await tick();
  assert.equal(getSync().queued, 1);
  goOnline();
  assert.equal(await p, true);
  assert.equal(r.state.present, true);
});

test("the spinner gate never flashes for 100ms and holds 400ms once shown", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const seen: boolean[] = [];
  const g = gate((v: boolean) => seen.push(v));
  g.set(true);
  mock.timers.tick(100);
  g.set(false);
  mock.timers.tick(1000);
  assert.deepEqual(seen, [], "a 100ms save shows nothing");

  g.set(true);
  mock.timers.tick(200);
  mock.timers.tick(1300);
  assert.deepEqual(seen, [true]);
  g.set(false);
  assert.deepEqual(seen, [true, false], "already shown 1300ms, hides at once");

  seen.length = 0;
  g.set(true);
  mock.timers.tick(200);
  mock.timers.tick(50);
  g.set(false);
  mock.timers.tick(349);
  assert.deepEqual(seen, [true]);
  mock.timers.tick(1);
  assert.deepEqual(seen, [true, false], "shown at 200ms, stays until 600ms");
});
