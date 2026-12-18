import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { hasUrl, inSendWindow, nextSendTime, textBody, withPrefix, zonedToUtc } from "./rules.ts";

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
  assert.equal(inSendWindow(pt("2026-12-18T16:00:00Z")), true); // 8:00 PST
  assert.equal(inSendWindow(pt("2026-12-18T15:59:00Z")), false); // 7:59 PST
  assert.equal(inSendWindow(pt("2026-12-19T04:59:00Z")), true); // 8:59 PM PST
  assert.equal(inSendWindow(pt("2026-12-19T05:00:00Z")), false); // 9:00 PM PST
  assert.equal(inSendWindow(pt("2027-06-18T15:00:00Z")), true); // 8:00 PDT
  assert.equal(inSendWindow(pt("2027-06-18T14:59:00Z")), false);
});

test("a text due in quiet hours waits for 8 am, a text in the window goes now", () => {
  const ok = pt("2026-12-18T20:00:00Z");
  assert.equal(nextSendTime(ok), ok);
  assert.equal(nextSendTime(pt("2026-12-19T06:00:00Z")).toISOString(), "2026-12-19T16:00:00.000Z"); // 10 PM Fri -> 8 AM Sat
  assert.equal(nextSendTime(pt("2026-12-18T12:00:00Z")).toISOString(), "2026-12-18T16:00:00.000Z"); // 4 AM -> 8 AM same day
  assert.equal(nextSendTime(pt("2027-03-14T06:00:00Z")).toISOString(), "2027-03-14T15:00:00.000Z"); // 10 PM PST before spring forward -> 8 AM PDT
});

test("zonedToUtc follows daylight saving", () => {
  assert.equal(zonedToUtc(2026, 12, 18, 15, 0).toISOString(), "2026-12-18T23:00:00.000Z");
  assert.equal(zonedToUtc(2027, 6, 18, 15, 0).toISOString(), "2027-06-18T22:00:00.000Z");
});
