import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { emailFromCredential, fallbackUrl, googleOutcome } from "./google-error.ts";

const token = (payload: object) =>
  `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

test("a school admin policy counts as blocked", () => {
  assert.equal(googleOutcome({ error: "admin_policy_enforced" }), "blocked");
  assert.equal(googleOutcome({ error: "access_denied", error_code: "admin_policy_enforced" }), "blocked");
  assert.equal(
    googleOutcome({ error: "access_denied", error_description: "Access blocked: your organization's policy restricts this app for users under 18" }),
    "blocked",
  );
});

test("a closed or declined chooser is a cancel, and anything else a failure", () => {
  assert.equal(googleOutcome({ error: "access_denied", error_description: "The user denied access" }), "cancelled");
  assert.equal(googleOutcome({ error: "server_error" }), "failed");
  assert.equal(googleOutcome({}), "failed");
});

test("the address comes out of the ID token when there is one", () => {
  assert.equal(emailFromCredential(token({ email: "JSmith@students.esuhsd.org" })), "jsmith@students.esuhsd.org");
  assert.equal(emailFromCredential(token({ sub: "1" })), "");
  assert.equal(emailFromCredential("not a token"), "");
  assert.equal(emailFromCredential(undefined), "");
});

test("a forced policy error lands on the email step with the address prefilled", () => {
  const url = new URL(fallbackUrl(googleOutcome({ error: "admin_policy_enforced" }), "jsmith@students.esuhsd.org", "/shifts"), "https://x");
  assert.equal(url.pathname, "/sign-in");
  assert.equal(url.searchParams.get("google"), "blocked");
  assert.equal(url.searchParams.get("email"), "jsmith@students.esuhsd.org");
  assert.equal(url.searchParams.get("next"), "/shifts");
});

test("a cancel goes back to sign-in quietly and an outside next is dropped", () => {
  assert.equal(fallbackUrl("cancelled"), "/sign-in");
  assert.equal(fallbackUrl("failed", "", "//evil.com"), "/sign-in?google=failed");
});
