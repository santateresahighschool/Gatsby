import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { getSync, getToasts, pause, resetForTests, redo, resume, setScope, toast, undo, write, type Commit, type Result } from "./write.ts";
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
let rows = 0;
function row() {
  const state = { present: false };
  const key = `signup:${++rows}:present`;
  const mark = (to: boolean, commit: Commit = ok, undoCommit: Commit = ok) =>
    write({ label: `Marked ${to ? "present" : "absent"}`, fail: "Could not mark", key, apply: () => (state.present = to), revert: () => (state.present = !to), commit, undoCommit });
  return { state, mark };
}

beforeEach(() => {
  mock.timers.reset();
  resetForTests();
  isOnline = true;
});

test("a success toast with Undo lasts 12s", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const r = row();
  await r.mark(true);
  assert.equal(r.state.present, true);
  const [t] = getToasts();
  assert.equal(t.text, "Marked present");
  assert.equal(t.action?.label, "Undo");
  mock.timers.tick(11999);
  assert.equal(getToasts().length, 1);
  mock.timers.tick(1);
  assert.equal(getToasts().length, 0);
});

test("a toast without a button still lasts 6s", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  toast("Saved");
  mock.timers.tick(5999);
  assert.equal(getToasts().length, 1);
  mock.timers.tick(1);
  assert.equal(getToasts().length, 0);
});

test("hover pauses a toast and leaving resumes the time it had left", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const id = toast("Saved");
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
  await write({ label: "Sent", key: "text:1", apply: () => n++, revert: () => n--, commit: ok });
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
    write({ label: `Add ${x}`, key: `item:${x}`, apply: () => state.push(x), revert: () => state.splice(state.indexOf(x), 1), commit, undoCommit: ok });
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

// A commit you settle by hand, and a log of when each server call starts and ends.
function manual() {
  const log: string[] = [];
  const calls: { name: string; id: string; settle: (r?: Result) => void }[] = [];
  const call = (name: string): Commit => (id) =>
    new Promise((res) => {
      log.push(`start ${name}`);
      calls.push({ name, id, settle: (r = { ok: true }) => (log.push(`end ${name}`), res(r)) });
    });
  const settle = async (name: string, r?: Result) => {
    await tick();
    calls.find((c) => c.name === name)!.settle(r);
    await tick();
    await tick();
  };
  return { log, calls, call, settle };
}

test("writes to one key reach the server one at a time, in order; other keys run alongside", async () => {
  const m = manual();
  let v = "a";
  const set = (key: string, to: string) => {
    const from = v;
    return write({ label: to, key, apply: () => (v = to), revert: () => (v = from), commit: m.call(to), undoCommit: ok });
  };
  set("k", "b");
  set("k", "c");
  set("other", "x");
  await tick();
  assert.deepEqual(m.log, ["start b", "start x"], "c waits for b, x does not");
  await m.settle("b");
  assert.deepEqual(m.log, ["start b", "start x", "end b", "start c"]);
});

test("an undo waits for its commit to land before undoing on the server", async () => {
  const m = manual();
  const r = row();
  void r.mark(true, m.call("commit"), m.call("undo"));
  const undone = undo();
  assert.equal(r.state.present, false, "the screen reverts at once");
  await tick();
  assert.deepEqual(m.log, ["start commit"]);
  await m.settle("commit");
  assert.deepEqual(m.log, ["start commit", "end commit", "start undo"]);
  await m.settle("undo");
  assert.equal(await undone, true);
  assert.equal(r.state.present, false);
});

test("undo while the commit is in flight, then the commit fails: one revert, no undo call, no Retry", async () => {
  const m = manual();
  let n = 0;
  let reverts = 0;
  const p = write({ label: "Added an hour", key: "ledger:1:hours", apply: () => n++, revert: () => (n--, reverts++), commit: m.call("commit"), undoCommit: m.call("undo") });
  const u = undo();
  assert.equal(n, 0);
  await m.settle("commit", { ok: false, error: "Locked" });
  assert.equal(await p, false);
  assert.equal(await u, true);
  assert.equal(n, 0, "a delta revert ran exactly once");
  assert.equal(reverts, 1);
  assert.ok(!m.log.includes("start undo"), "nothing to undo on the server");
  assert.ok(!getToasts().some((t: { tone: string }) => t.tone === "error"), "the user got what he asked for");
  const again = redo();
  assert.equal(n, 1, "redo is still there");
  await tick();
  assert.equal(m.calls.filter((c) => c.name === "commit").length, 2, "and commits again");
  assert.notEqual(m.calls[1].id, m.calls[0].id, "as a new intent");
  await m.calls[1].settle();
  assert.equal(await again, true);
});

test("a failed write superseded by a newer one that landed stays silent and does not offer Retry", async () => {
  let v = "a";
  const set = (to: string, commit: Commit) => {
    const from = v;
    return write({ label: `Set ${to}`, key: "shift:1:title", apply: () => (v = to), revert: () => (v = from), commit, undoCommit: ok });
  };
  const p1 = set("b", later(10, { ok: false, error: "Nope" }));
  const p2 = set("c", later(5));
  assert.deepEqual(await Promise.all([p1, p2]), [false, true]);
  assert.equal(v, "c");
  assert.ok(!getToasts().some((t: { tone: string }) => t.tone === "error"));
  await undo();
  assert.equal(v, "b", "the newer write is the one on the stack");
  assert.equal(await undo(), false, "the failed one left the stack");
});

test("a Retry queued behind a newer in-flight write counts as the newer one", async () => {
  let v = "a";
  const set = (to: string, commit: Commit) => {
    const from = v;
    return write({ label: `Set ${to}`, key: "shift:2:title", apply: () => (v = to), revert: () => (v = from), commit, undoCommit: ok });
  };
  let calls = 0;
  const flaky: Commit = async () => (++calls === 1 ? { ok: false, error: "Nope" } : { ok: true });
  assert.equal(await set("b", flaky), false);
  const retry = getToasts().find((t: { tone: string }) => t.tone === "error")!.action!;
  const pc = set("c", later(10, { ok: false, error: "Late" }));
  retry.run();
  assert.equal(await pc, false);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(v, "b", "the Retry reached the server last, so its value stands");
  assert.ok(!getToasts().some((t: { tone: string; text: string }) => t.tone === "error" && t.text.includes("Late")), "the older failure is superseded");
});

test("every write gets its own request id; a replay and a Retry resend the same one; an undo has its own", async () => {
  const ids: string[] = [];
  let calls = 0;
  const flaky: Commit = async (id) => {
    ids.push(id);
    calls++;
    if (calls === 1) {
      isOnline = false;
      throw new TypeError("Failed to fetch");
    }
    return calls === 2 ? { ok: false, error: "Locked" } : { ok: true };
  };
  const undoIds: string[] = [];
  let n = 0;
  const p = write({ label: "Marked", key: "signup:9:present", apply: () => n++, revert: () => n--, commit: flaky, undoCommit: async (id) => (undoIds.push(id), { ok: true }) });
  await tick();
  goOnline();
  assert.equal(await p, false);
  assert.equal(n, 0);
  getToasts().find((t: { tone: string }) => t.tone === "error")!.action!.run();
  await tick();
  await tick();
  assert.equal(n, 1);
  assert.equal(ids.length, 3);
  assert.equal(new Set(ids).size, 1, "replay and Retry are the same intent");
  await undo();
  assert.equal(undoIds.length, 1);
  assert.notEqual(undoIds[0], ids[0]);
  await write({ label: "Other", key: "signup:10:present", apply: () => {}, revert: () => {}, commit: async (id) => (ids.push(id), { ok: true }) });
  assert.notEqual(ids.at(-1), ids[0]);
});

test("offline replay keeps send order even when an earlier call fails mid-flight", async () => {
  const sent: string[] = [];
  let drop: (() => void) | null = null;
  const first: Commit = async () => {
    if (!sent.includes("tried")) {
      sent.push("tried");
      await new Promise<void>((r) => (drop = r));
      throw new TypeError("Failed to fetch");
    }
    sent.push("first");
    return { ok: true };
  };
  const second: Commit = async () => (sent.push("second"), { ok: true });
  const p1 = write({ label: "1", key: "a", apply: () => {}, revert: () => {}, commit: first });
  await tick();
  goOffline();
  const p2 = write({ label: "2", key: "b", apply: () => {}, revert: () => {}, commit: second });
  await tick();
  drop!();
  await tick();
  await tick();
  assert.deepEqual(getSync(), { pending: 0, queued: 2, offline: true });
  goOnline();
  assert.deepEqual(await Promise.all([p1, p2]), [true, true]);
  assert.deepEqual(sent, ["tried", "first", "second"], "requeued in the order it was made, not the order it failed");
});

test("a new page empties the undo stack and takes Undo off its toasts; writes still finish and revert", async () => {
  setScope("/teacher/signups");
  const r = row();
  await r.mark(true);
  const m = manual();
  const s = row();
  const p = s.mark(true, m.call("slow"));
  setScope("/teacher/students");
  assert.ok(getToasts().every((t: { action?: unknown }) => !t.action), "no Undo for a page that is gone");
  assert.equal(await undo(), false);
  assert.equal(r.state.present, true, "nothing from the old page was reverted");
  await m.settle("slow", { ok: false, error: "Locked" });
  assert.equal(await p, false);
  assert.equal(s.state.present, false, "a refused write still reverts");
  const err = getToasts().find((t: { tone: string }) => t.tone === "error")!;
  assert.equal(err.text, "Could not mark. Locked");
  assert.equal(err.action, undefined, "no Retry into a page that is gone");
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
