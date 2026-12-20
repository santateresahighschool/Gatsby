import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { claimSubscription, remindMode, shouldOffer, unblockSteps } from "./push.ts";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36";
const full = { key: true, worker: true, push: true, notify: true, permission: "default", ua: ANDROID, standalone: false };

test("remindMode: push works, so the switch shows", () => {
  assert.equal(remindMode(full), "ready");
  assert.equal(remindMode({ ...full, permission: "granted" }), "ready");
});

test("remindMode: blocked shows steps instead of a dead switch", () => {
  assert.equal(remindMode({ ...full, permission: "denied" }), "blocked");
});

test("remindMode: iPhone Safari tab points at the Home Screen, the installed app gets the switch", () => {
  const tab = { ...full, ua: IPHONE, push: false, notify: false };
  assert.equal(remindMode(tab), "install");
  assert.equal(remindMode({ ...tab, push: true, notify: true, standalone: true }), "ready");
});

test("remindMode: hidden on desktop without push, or with no VAPID key", () => {
  assert.equal(remindMode({ ...full, ua: DESKTOP, push: false }), "hidden");
  assert.equal(remindMode({ ...full, worker: false }), "hidden");
  assert.equal(remindMode({ ...full, key: false }), "hidden");
  assert.equal(remindMode({ ...full, key: false, ua: IPHONE, push: false }), "hidden");
});

test("unblockSteps: names the iPhone or Android path", () => {
  assert.match(unblockSteps(IPHONE), /Settings > Notifications > Gatsby/);
  assert.match(unblockSteps(ANDROID), /lock icon/);
});

test("claimSubscription: posts this browser's subscription so the signed-in student owns it", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response("{}");
  }) as typeof fetch;
  try {
    await claimSubscription({ toJSON: () => ({ endpoint: "https://push.example/a", keys: { p256dh: "p", auth: "a" } }) });
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/reminders/subscribe");
  assert.equal(calls[0].init.method, "POST");
  assert.match(String(calls[0].init.body), /push\.example\/a/);
});

test("claimSubscription: offline is swallowed", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error("offline");
  }) as typeof fetch;
  try {
    await claimSubscription({ toJSON: () => ({}) });
  } finally {
    globalThis.fetch = real;
  }
});

test("shouldOffer: only on a push-ready phone that has not been asked", () => {
  assert.equal(shouldOffer("ready", "default", false), true);
  assert.equal(shouldOffer("ready", "default", true), false);
  assert.equal(shouldOffer("ready", "granted", false), false);
  assert.equal(shouldOffer("ready", "denied", false), false);
  assert.equal(shouldOffer("install", "default", false), false);
  assert.equal(shouldOffer("hidden", "default", false), false);
});
