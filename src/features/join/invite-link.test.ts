import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { inviteToken } from "./invite-link.ts";

test("a pasted invite link, with or without the address around it, gives its token", () => {
  assert.equal(inviteToken("https://sths.ourgatsby.com/join/Ab3-x_9Qk"), "Ab3-x_9Qk");
  assert.equal(inviteToken("  ourgatsby.com/join/abcd1234?utm=x  "), "abcd1234");
  assert.equal(inviteToken("Join us: https://ourgatsby.com/join/Zz99Zz99 see you there"), "Zz99Zz99");
});

test("anything else is not an invite", () => {
  for (const bad of ["", "hello", "https://ourgatsby.com/sign-in", "/join/", "/join/ab"]) assert.equal(inviteToken(bad), null, bad);
});
