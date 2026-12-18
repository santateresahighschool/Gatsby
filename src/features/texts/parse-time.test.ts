import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { parseLeaveTime } from "./parse-time.ts";

// Shift 3:00 to 5:00 PM Pacific on 2026-12-18; the student checked in at 3:02 and is asked at 5:30.
const ctx = {
  tz: "America/Los_Angeles",
  checkedInAt: new Date("2026-12-18T23:02:00Z"),
  endsAt: new Date("2026-12-19T01:00:00Z"),
  now: new Date("2026-12-19T01:30:00Z"),
};
const at = (reply: string) => {
  const r = parseLeaveTime(reply, ctx);
  return r.ok ? r.at.toISOString() : r.reason;
};

test("clock times with and without am or pm", () => {
  assert.equal(at("4:30"), "2026-12-19T00:30:00.000Z");
  assert.equal(at("430pm"), "2026-12-19T00:30:00.000Z");
  assert.equal(at("4:30 pm"), "2026-12-19T00:30:00.000Z");
  assert.equal(at("4:30PM."), "2026-12-19T00:30:00.000Z");
  assert.equal(at("4pm"), "2026-12-19T00:00:00.000Z");
  assert.equal(at("430"), "2026-12-19T00:30:00.000Z");
  assert.equal(at("16:30"), "2026-12-19T00:30:00.000Z");
  assert.equal(at("4 p.m."), "2026-12-19T00:00:00.000Z");
});

test("filler words around the time are ignored", () => {
  assert.equal(at("I left at 4:30"), "2026-12-19T00:30:00.000Z");
  assert.equal(at("around 4:15 pm!"), "2026-12-19T00:15:00.000Z");
  assert.equal(at("  About 430 "), "2026-12-19T00:30:00.000Z");
});

test("relative times count back from the reply", () => {
  assert.equal(at("just now"), "2026-12-19T01:30:00.000Z");
  assert.equal(at("now"), "2026-12-19T01:30:00.000Z");
  assert.equal(at("an hour ago"), "2026-12-19T00:30:00.000Z");
  assert.equal(at("1 hour ago"), "2026-12-19T00:30:00.000Z");
  assert.equal(at("30 min ago"), "2026-12-19T01:00:00.000Z");
  assert.equal(at("half an hour ago"), "2026-12-19T01:00:00.000Z");
  assert.equal(at("an hour and a half ago"), "2026-12-19T00:00:00.000Z");
  assert.equal(at("two hours ago"), "2026-12-18T23:30:00.000Z");
});

test("a time before check-in or after the shift window is out of range", () => {
  assert.equal(at("2:00pm"), "out_of_range");
  assert.equal(at("4 hours ago"), "out_of_range");
  assert.equal(at("11:30pm"), "out_of_range");
});

test("a reply that is not a time is unparsed", () => {
  for (const r of ["", "yes", "idk", "25:00", "4:75", "13pm", "thanks!"]) assert.equal(at(r), "unparsed", r);
});

test("a time in the future is out of range", () => {
  const early = { ...ctx, now: new Date("2026-12-19T00:00:00Z") };
  const r = parseLeaveTime("4:45", early);
  assert.equal(r.ok, false);
});

test("a stay past midnight lands on the next day", () => {
  const late = {
    tz: "America/Los_Angeles",
    checkedInAt: new Date("2026-12-19T03:00:00Z"), // 7 PM
    endsAt: new Date("2026-12-19T07:30:00Z"), // 11:30 PM
    now: new Date("2026-12-19T08:30:00Z"), // 12:30 AM
  };
  const r = parseLeaveTime("12:10 am", late);
  assert.equal(r.ok && r.at.toISOString(), "2026-12-19T08:10:00.000Z");
});

test("clock replies are read in the school's zone", () => {
  // Shift 3:00 to 5:00 PM Eastern on 2026-12-18.
  const ny = {
    tz: "America/New_York",
    checkedInAt: new Date("2026-12-18T20:02:00Z"),
    endsAt: new Date("2026-12-18T22:00:00Z"),
    now: new Date("2026-12-18T22:30:00Z"),
  };
  const r = parseLeaveTime("4:30", ny);
  assert.equal(r.ok && r.at.toISOString(), "2026-12-18T21:30:00.000Z");
  const la = parseLeaveTime("4:30", { ...ny, tz: "America/Los_Angeles" });
  assert.equal(la.ok, false); // 4:30 PM in LA is 00:30Z, hours after this shift
});
