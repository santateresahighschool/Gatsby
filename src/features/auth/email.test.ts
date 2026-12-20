import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { cleanCode, cleanNext, inAppBrowser, normalizeEmail, offShape, safeNext, schoolDomains, rosterWhy, signInHeading, signInHref, suggestEmail, switchHref } from "./email.ts";

test("pasted codes keep only the digits", () => {
  assert.equal(cleanCode("Your code is 482 913"), "482913");
  assert.equal(cleanCode("482-913-77"), "482913");
});

test("emails are trimmed, lowercased and lose a trailing dot", () => {
  assert.equal(normalizeEmail("  JSmith@Students.ESUHSD.org. "), "jsmith@students.esuhsd.org");
});

const D = ["students.esuhsd.org", "esuhsd.org"];

test("domain slips and bare usernames get a suggestion", () => {
  assert.equal(suggestEmail("jsmith@student.esuhsd.org", D), "jsmith@students.esuhsd.org");
  assert.equal(suggestEmail("jsmith@students.esusd.org", D), "jsmith@students.esuhsd.org");
  assert.equal(suggestEmail("jsmith@esuhsd.com", D), "jsmith@esuhsd.org");
  assert.equal(suggestEmail("jsmith@gmail.con", D), "jsmith@gmail.com");
  assert.equal(suggestEmail("jsmith", D), "jsmith@students.esuhsd.org");
});

test("correct and unrelated addresses get no suggestion", () => {
  assert.equal(suggestEmail("jsmith@students.esuhsd.org", D), null);
  assert.equal(suggestEmail("coach@esuhsd.org", D), null);
  assert.equal(suggestEmail("someone@gmail.com", D), null);
  assert.equal(suggestEmail("", D), null);
});

test("with no school domains a bare username gets no suggestion", () => {
  assert.equal(suggestEmail("jsmith", []), null);
});

test("next must be a same-origin path", () => {
  assert.equal(cleanNext("//evil.com"), null);
  assert.equal(cleanNext("https://evil.com"), null);
  assert.equal(cleanNext("/\\evil.com"), null);
  assert.equal(cleanNext("/shifts?shift=1"), "/shifts?shift=1");
});

test("next falls back to the role home when the role may not open it", () => {
  assert.equal(safeNext("//evil.com", "/shifts"), "/shifts");
  assert.equal(safeNext("/teacher/review", "/shifts"), "/shifts");
  assert.equal(safeNext("/join/abc_DEF-123", "/not-on-roster?why=pending"), "/join/abc_DEF-123");
  assert.equal(safeNext("/join/abc/../x", "/not-on-roster?why=pending"), "/not-on-roster?why=pending");
  assert.equal(safeNext("/teacher/review", "/teacher"), "/teacher/review");
  assert.equal(safeNext("/shifts", "/not-on-roster?why=pending"), "/not-on-roster?why=pending");
  assert.equal(safeNext("/start", "/not-on-roster?why=domain_not_allowed"), "/start");
  assert.equal(safeNext("/start?from=canvas-hours", "/not-on-roster?why=domain_not_allowed"), "/start?from=canvas-hours");
  assert.equal(safeNext("/start", "/shifts"), "/shifts");
  assert.equal(safeNext("/start", "/teacher"), "/start");
});

const SHAPES = { "students.esuhsd.org": "^[a-z]+[0-9]{4}$" };

test("a student address that misses its school's shape is flagged, never blocked", () => {
  assert.equal(offShape("smithjo1234@students.esuhsd.org", SHAPES), false);
  assert.equal(offShape("  SmithJo1234@Students.ESUHSD.org ", SHAPES), false);
  assert.equal(offShape("jsmith@students.esuhsd.org", SHAPES), true);
  assert.equal(offShape("smithjo12@students.esuhsd.org", SHAPES), true);
});

test("the shape applies only to the domain that publishes it, and a bad pattern is ignored", () => {
  assert.equal(offShape("coach@esuhsd.org", SHAPES), false);
  assert.equal(offShape("kid@gmail.com", SHAPES), false);
  assert.equal(offShape("jsmith", SHAPES), false);
  assert.equal(offShape("jsmith@students.esuhsd.org", {}), false);
  assert.equal(offShape("jsmith@students.esuhsd.org", { "students.esuhsd.org": "([" }), false);
});

test("on the apex a mailbox typo gets a fix and a bare username gets none", () => {
  assert.equal(suggestEmail("jsmith@gmial.com", []), "jsmith@gmail.com");
  assert.equal(suggestEmail("jsmith@gmail.con", []), "jsmith@gmail.com");
  assert.equal(suggestEmail("jsmith@yahooo.com", []), "jsmith@yahoo.com");
  assert.equal(suggestEmail("jsmith", []), null);
  assert.equal(suggestEmail("jsmith@gmail.com", []), null);
});

test("the apex never suggests another school's domain", () => {
  assert.equal(suggestEmail("jsmith@students.esuhsd.org", []), null);
  assert.equal(suggestEmail("jsmith@student.esuhsd.org", []), null);
});

test("a school's own address offers only that school's domains, students first", () => {
  const row = { student_domains: ["Students.Mine.org"], staff_domains: ["mine.org", "students.mine.org"], student_email_shape: "^[a-z]+$" };
  assert.deepEqual(schoolDomains(row), { domains: ["students.mine.org", "mine.org"], shapes: { "students.mine.org": "^[a-z]+$" } });
  assert.deepEqual(schoolDomains(null), { domains: [], shapes: {} });
});

test("a signed-out visit keeps the page it wanted", () => {
  assert.equal(signInHref("/teacher/review?x=1"), "/sign-in?next=%2Fteacher%2Freview%3Fx%3D1");
  assert.equal(signInHref("/"), "/sign-in");
  assert.equal(signInHref(""), "/sign-in"); // signing out with no next lands on sign-in, not the front page
  assert.equal(signInHref("//evil.com"), "/sign-in");
  assert.equal(signInHref(undefined), "/sign-in"); // the header link stays plain
  assert.equal(signInHref("/start"), "/sign-in?next=%2Fstart"); // Get started
  assert.equal(signInHref("/join/abc", "personal"), "/sign-in?next=%2Fjoin%2Fabc&notice=personal"); // a personal address was refused
  assert.equal(signInHref("", "personal"), "/sign-in?notice=personal");
  assert.equal(switchHref("/start"), "/sign-in?next=%2Fstart&switch=1"); // sign-out keeps the intent and flags the switch
  assert.equal(switchHref(""), "/sign-in?switch=1");
  assert.equal(switchHref("//evil.com"), "/sign-in?switch=1");
  assert.equal(switchHref("/join/abc", "personal"), "/sign-in?next=%2Fjoin%2Fabc&notice=personal&switch=1"); // a refused personal address still forgets the remembered one
});

test("the sign-in heading follows where the person was headed", () => {
  assert.equal(signInHeading("/join/abc").title, "Sign in to join your school");
  assert.equal(signInHeading("/c/123456").title, "Sign in to check in");
  assert.equal(signInHeading("/kiosk").title, "Sign in to check in");
  assert.equal(signInHeading("/check-in/ticket").title, "Sign in to finish checking in"); // a scan waiting in a cookie
  assert.match(signInHeading("/check-in/ticket").sub, /10 minutes/);
  assert.equal(signInHeading("/start").title, "Start your school");
  assert.equal(signInHeading("").title, "Sign in to Gatsby");
});

test("app browsers are named and ordinary browsers are not", () => {
  assert.equal(inAppBrowser("Mozilla/5.0 (iPhone) AppleWebKit Mobile/15E148 Instagram 300.0"), "Instagram");
  assert.equal(inAppBrowser("Mozilla/5.0 (Linux; Android 14; Pixel; wv) Chrome/120"), "This app");
  assert.equal(inAppBrowser("Mozilla/5.0 (iPhone) AppleWebKit Version/17 Mobile/15E148 Safari/604.1"), null);
  assert.equal(inAppBrowser("Mozilla/5.0 (iPhone) FxiOS/120 Mobile/15E148 Safari/605.1"), null);
});

test("Get started's next reads as the adviser sign-in, the header's plain link as the general one", () => {
  assert.equal(signInHeading("/start").title, "Start your school");
  assert.match(signInHeading("/start").sub, /personal address/);
  assert.equal(signInHeading(undefined).title, "Sign in to Gatsby");
});

test("rosterWhy: only a missing school gets the join-or-start fork", () => {
  for (const w of ["", undefined, "domain_not_allowed", "not_on_roster"]) assert.equal(rosterWhy(w), "fork");
  assert.equal(rosterWhy("pending"), "pending");
  assert.equal(rosterWhy("disabled"), "disabled");
  assert.equal(rosterWhy("account_disabled"), "disabled");
  assert.equal(rosterWhy("email_already_claimed"), "email_already_claimed");
  assert.equal(rosterWhy("scan"), "scan");
  assert.equal(rosterWhy("not_a_member"), "not_a_member");
  assert.equal(rosterWhy("error"), "error");
  assert.equal(rosterWhy("canceling statement due to statement timeout"), "error");
});

test("the pricing school tier sends an adviser to start a school after sign-in", () => {
  assert.equal(signInHref("/start"), "/sign-in?next=%2Fstart");
});
