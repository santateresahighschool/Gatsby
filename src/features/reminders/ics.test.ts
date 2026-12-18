import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { buildIcs, googleCalendarUrl, zonedToDate } from "./ics.ts";

const LA = "America/Los_Angeles";

test("school wall time becomes the right UTC instant in winter and summer", () => {
  assert.equal(zonedToDate("2026-12-18", "15:00", LA).toISOString(), "2026-12-18T23:00:00.000Z");
  assert.equal(zonedToDate("2026-06-10", "15:00", LA).toISOString(), "2026-06-10T22:00:00.000Z");
  assert.equal(zonedToDate("2026-03-08", "12:00", LA).toISOString(), "2026-03-08T19:00:00.000Z");
});

const shift = {
  uid: "abc",
  title: "After-school help, room 204; bring a pen",
  location: "Rm 204",
  startsAt: zonedToDate("2026-12-18", "15:00", LA),
  endsAt: zonedToDate("2026-12-18", "16:30", LA),
};

test("ics carries times, escaped title, location and both alarms", () => {
  const ics = buildIcs(shift, new Date("2026-12-01T00:00:00Z"));
  assert.match(ics, /DTSTART:20261218T230000Z\r\n/);
  assert.match(ics, /DTEND:20261219T003000Z\r\n/);
  assert.match(ics, /SUMMARY:After-school help\\, room 204\; bring a pen\r\n/);
  assert.match(ics, /LOCATION:Rm 204\r\n/);
  assert.match(ics, /TRIGGER:-P1D\r\n/);
  assert.match(ics, /TRIGGER:-PT2H\r\n/);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
});

test("long lines fold at 75 octets", () => {
  const ics = buildIcs({ ...shift, title: "x".repeat(200) });
  for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75);
});

test("google link carries the same instants", () => {
  const url = new URL(googleCalendarUrl(shift, LA));
  assert.equal(url.searchParams.get("dates"), "20261218T230000Z/20261219T003000Z");
  assert.equal(url.searchParams.get("ctz"), "America/Los_Angeles");
});

test("a New York school's wall time follows its own daylight saving", () => {
  const NY = "America/New_York";
  assert.equal(zonedToDate("2026-12-18", "15:00", NY).toISOString(), "2026-12-18T20:00:00.000Z");
  assert.equal(zonedToDate("2026-06-10", "15:00", NY).toISOString(), "2026-06-10T19:00:00.000Z");
  assert.equal(zonedToDate("2027-03-14", "12:00", NY).toISOString(), "2027-03-14T16:00:00.000Z"); // spring-forward day, already EDT
  assert.equal(zonedToDate("2027-11-07", "12:00", NY).toISOString(), "2027-11-07T17:00:00.000Z"); // fall-back day, already EST
});

test("google link names the school's zone, whichever it is", () => {
  assert.equal(new URL(googleCalendarUrl(shift, "America/New_York")).searchParams.get("ctz"), "America/New_York");
  assert.equal(new URL(googleCalendarUrl(shift, "Pacific/Auckland")).searchParams.get("ctz"), "Pacific/Auckland");
});
