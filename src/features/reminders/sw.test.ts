import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

type Handler = (e: unknown) => void;

// Runs public/sw.js against a stand-in worker scope and taps a notification.
async function tap(clients: unknown[], data: unknown = { url: "/shifts" }) {
  const handlers: Record<string, Handler> = {};
  const opened: string[] = [];
  const self = {
    location: { origin: "https://ourgatsby.com" },
    addEventListener: (n: string, h: Handler) => (handlers[n] = h),
    clients: { matchAll: async () => clients, openWindow: async (u: string) => void opened.push(u) },
  };
  new Function("self", readFileSync("public/sw.js", "utf8"))(self);
  let pending: Promise<unknown> = Promise.resolve();
  handlers.notificationclick({ notification: { close() {}, data }, waitUntil: (p: Promise<unknown>) => (pending = p) });
  await pending;
  return opened;
}

const win = (url: string, o: { focused?: boolean; fail?: boolean } = {}) => {
  const c = {
    url,
    focused: !!o.focused,
    navigated: "",
    didFocus: false,
    navigate: async (u: string) => {
      if (o.fail) throw new Error("uncontrolled");
      c.navigated = u;
      return c;
    },
    focus: async () => void (c.didFocus = true),
  };
  return c;
};

test("notificationclick: sends an open Gatsby window to the reminder page and focuses it", async () => {
  const w = win("https://ourgatsby.com/hours");
  assert.deepEqual(await tap([w]), []);
  assert.equal(w.navigated, "/shifts");
  assert.equal(w.didFocus, true);
});

test("notificationclick: prefers the focused window and ignores other sites", async () => {
  const other = win("https://example.com/x", { focused: true });
  const a = win("https://ourgatsby.com/a");
  const b = win("https://ourgatsby.com/b", { focused: true });
  await tap([other, a, b]);
  assert.deepEqual([other.navigated, a.navigated, b.navigated], ["", "", "/shifts"]);
});

test("notificationclick: opens a new window when none is open or the open one cannot navigate", async () => {
  assert.deepEqual(await tap([]), ["/shifts"]);
  assert.deepEqual(await tap([win("https://ourgatsby.com/hours", { fail: true })], { url: "/shifts?open=1" }), ["/shifts?open=1"]);
});
