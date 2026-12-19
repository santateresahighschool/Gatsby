import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { remindMode, unblockSteps } from "./push.ts";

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
