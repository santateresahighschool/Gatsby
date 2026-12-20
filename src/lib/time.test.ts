import { mock, test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { dayLabel, instant, isLive, isPast, local, nowIn } from "./time.ts";

const NY = "America/New_York";
const AKL = "Pacific/Auckland";

test("local() reads the wall clock of the zone it is given", () => {
  assert.deepEqual(local("2026-12-19T03:30:00Z", NY), { date: "2026-12-18", time: "22:30" });
  assert.deepEqual(local("2026-12-19T03:30:00Z", AKL), { date: "2026-12-19", time: "16:30" });
});

test("local() follows New York spring forward on 2027-03-14", () => {
  assert.deepEqual(local("2027-03-14T06:59:00Z", NY), { date: "2027-03-14", time: "01:59" });
  assert.deepEqual(local("2027-03-14T07:00:00Z", NY), { date: "2027-03-14", time: "03:00" });
});

test("local() follows New York fall back on 2027-11-07", () => {
  assert.deepEqual(local("2027-11-07T05:59:00Z", NY), { date: "2027-11-07", time: "01:59" });
  assert.deepEqual(local("2027-11-07T06:00:00Z", NY), { date: "2027-11-07", time: "01:00" });
});

test("isPast, isLive and dayLabel use the school's zone, not the machine's", () => {
  const t = mock.method(Date, "now", () => Date.parse("2026-12-19T03:30:00Z")); // 10:30 PM Dec 18 in New York, 4:30 PM Dec 19 in Auckland
  try {
    assert.deepEqual(nowIn(NY), { date: "2026-12-18", time: "22:30" });
    assert.equal(isPast("2026-12-18", "22:00", NY), true);
    assert.equal(isPast("2026-12-18", "23:00", NY), false);
    assert.equal(isPast("2026-12-18", "23:00", AKL), true);
    assert.equal(isLive("2026-12-18", "22:00", "23:00", NY), true);
    assert.equal(isLive("2026-12-18", "22:00", "23:00", AKL), false);
    assert.equal(dayLabel("2026-12-18", NY), "Today, Fri Dec 18");
    assert.equal(dayLabel("2026-12-19", NY), "Sat Dec 19");
    assert.equal(dayLabel("2026-12-19", AKL), "Today, Sat Dec 19");
  } finally {
    t.mock.restore();
  }
});

test("instant turns school wall time into the real moment, either side of daylight saving", () => {
  assert.equal(instant("2026-12-18", "15:00", "America/Los_Angeles"), "2026-12-18T23:00:00.000Z");
  assert.equal(instant("2026-07-01", "15:00", "America/Los_Angeles"), "2026-07-01T22:00:00.000Z");
  assert.equal(instant("2026-03-08", "15:00", "America/Los_Angeles"), "2026-03-08T22:00:00.000Z");
  assert.equal(instant("2026-12-19", "09:30", "Pacific/Auckland"), "2026-12-18T20:30:00.000Z");
});
