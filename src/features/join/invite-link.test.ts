import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { inviteMessage, inviteToken, shareLabel } from "./invite-link.ts";

test("a pasted invite link, with or without the address around it, gives its token", () => {
  assert.equal(inviteToken("https://sths.ourgatsby.com/join/Ab3-x_9Qk"), "Ab3-x_9Qk");
  assert.equal(inviteToken("  ourgatsby.com/join/abcd1234?utm=x  "), "abcd1234");
  assert.equal(inviteToken("Join us: https://ourgatsby.com/join/Zz99Zz99 see you there"), "Zz99Zz99");
});

test("anything else is not an invite", () => {
  for (const bad of ["", "hello", "https://ourgatsby.com/sign-in", "/join/", "/join/ab"]) assert.equal(inviteToken(bad), null, bad);
});

test("the invite sentence names the school and falls back without one", () => {
  assert.equal(inviteMessage("Santa Teresa High", "student"), "Join Santa Teresa High ASB on Gatsby to sign up for shifts.");
  assert.equal(inviteMessage("  "), "Join our ASB on Gatsby to sign up for shifts.");
  assert.equal(inviteMessage("Santa Teresa High", "staff"), "Join Santa Teresa High staff on Gatsby.");
});

test("the share step counts arrivals only once someone has joined", () => {
  assert.equal(shareLabel(0, 38), "Share with students");
  assert.equal(shareLabel(12, 38), "Share with students, 12 of 38 joined");
  assert.equal(shareLabel(5, 3), "Share with students, 5 of 5 joined");
});
