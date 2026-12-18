import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { hasUrl, inSendWindow, nextSendTime, textBody, withPrefix, zonedToUtc } from "./rules.ts";

const LA = "America/Los_Angeles";
const pt = (iso: string) => new Date(iso);

test("every text starts with Gatsby: and the prefix is never doubled", () => {
  assert.equal(withPrefix("Your shift starts at 3:00 PM."), "Gatsby: Your shift starts at 3:00 PM.");
  assert.equal(withPrefix("Gatsby: already"), "Gatsby: already");
  assert.equal(textBody("hello"), "Gatsby: hello");
});

test("urls are refused, plain times and places are not", () => {
  for (const t of ["see https://ourgatsby.com/x", "go to www.thing.org", "ourgatsby.com", "bit.ly/abc", "a//b"]) {
    assert.equal(hasUrl(t), true, t);
    assert.throws(() => textBody(t), /text_has_url/);
  }
  for (const t of ["Setup starts at 3:30 PM in Rm 204.", "Arrive 5 min early, Mr. Pham.", "Bring a jacket."]) assert.equal(hasUrl(t), false, t);
});

test("a body that no longer fits one segment is refused", () => {
  assert.throws(() => textBody("x".repeat(160)), /text_too_long/);
  assert.equal(textBody("x".repeat(152)).length, 160);
});

test("send window is 8 am to 9 pm Pacific, in winter and summer", () => {
  assert.equal(inSendWindow(pt("2026-12-18T16:00:00Z"), LA), true); // 8:00 PST
  assert.equal(inSendWindow(pt("2026-12-18T15:59:00Z"), LA), false); // 7:59 PST
  assert.equal(inSendWindow(pt("2026-12-19T04:59:00Z"), LA), true); // 8:59 PM PST
  assert.equal(inSendWindow(pt("2026-12-19T05:00:00Z"), LA), false); // 9:00 PM PST
  assert.equal(inSendWindow(pt("2027-06-18T15:00:00Z"), LA), true); // 8:00 PDT
  assert.equal(inSendWindow(pt("2027-06-18T14:59:00Z"), LA), false);
});

test("a text due in quiet hours waits for 8 am, a text in the window goes now", () => {
  const ok = pt("2026-12-18T20:00:00Z");
  assert.equal(nextSendTime(ok, LA), ok);
  assert.equal(nextSendTime(pt("2026-12-19T06:00:00Z"), LA).toISOString(), "2026-12-19T16:00:00.000Z"); // 10 PM Fri -> 8 AM Sat
  assert.equal(nextSendTime(pt("2026-12-18T12:00:00Z"), LA).toISOString(), "2026-12-18T16:00:00.000Z"); // 4 AM -> 8 AM same day
  assert.equal(nextSendTime(pt("2027-03-14T06:00:00Z"), LA).toISOString(), "2027-03-14T15:00:00.000Z"); // 10 PM PST before spring forward -> 8 AM PDT
});

test("zonedToUtc follows daylight saving", () => {
  assert.equal(zonedToUtc(2026, 12, 18, 15, 0, LA).toISOString(), "2026-12-18T23:00:00.000Z");
  assert.equal(zonedToUtc(2027, 6, 18, 15, 0, LA).toISOString(), "2027-06-18T22:00:00.000Z");
});

test("the send window and quiet-hours wait follow the school's zone", () => {
  const NY = "America/New_York";
  assert.equal(inSendWindow(pt("2026-12-18T13:00:00Z"), NY), true); // 8:00 EST
  assert.equal(inSendWindow(pt("2026-12-18T12:59:00Z"), NY), false);
  assert.equal(inSendWindow(pt("2026-12-18T13:30:00Z"), LA), false); // 5:30 AM in LA, 8:30 AM in New York
  assert.equal(inSendWindow(pt("2026-12-18T13:30:00Z"), NY), true);
  assert.equal(nextSendTime(pt("2026-12-19T03:00:00Z"), NY).toISOString(), "2026-12-19T13:00:00.000Z"); // 10 PM EST -> 8 AM EST
  assert.equal(nextSendTime(pt("2027-03-14T03:00:00Z"), NY).toISOString(), "2027-03-14T12:00:00.000Z"); // 10 PM EST before spring forward -> 8 AM EDT
  assert.equal(zonedToUtc(2027, 11, 7, 15, 0, NY).toISOString(), "2027-11-07T20:00:00.000Z");
});
