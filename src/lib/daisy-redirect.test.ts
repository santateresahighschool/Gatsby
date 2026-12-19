import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { daisyRedirect, daisyRedirectSegments } from "./daisy-redirect.ts";

test("Daisy paths on sths go to Daisy with path and query intact", () => {
  assert.equal(daisyRedirect("sths", "/clubs/robotics", ""), "https://ourdaisy.com/clubs/robotics");
  assert.equal(daisyRedirect("sths", "/clubs/robotics/calendar.ics", "?x=1"), "https://ourdaisy.com/clubs/robotics/calendar.ics?x=1");
  assert.equal(daisyRedirect("sths", "/rpo", ""), "https://ourdaisy.com/rpo");
  assert.equal(daisyRedirect("sths", "/share", "?a=b&c=d"), "https://ourdaisy.com/share?a=b&c=d");
  assert.equal(daisyRedirect("sths", "/rpo-form-2026-27.pdf", ""), "https://ourdaisy.com/rpo-form-2026-27.pdf");
});

test("Gatsby paths on sths, and every path on another school, stay put", () => {
  for (const p of ["/", "/shifts", "/hours", "/sign-in", "/c/abc", "/teacher/review", "/join/xyz", "/api/texts", "/clubsy", "/clubs-x"])
    assert.equal(daisyRedirect("sths", p, ""), null, p);
  assert.equal(daisyRedirect("lincoln", "/clubs/robotics", ""), null);
});

test("no redirected segment is a Gatsby route", () => {
  const app = new URL("../app", import.meta.url).pathname;
  const names = readdirSync(app).filter((n) => !n.startsWith("("));
  const grouped = readdirSync(app).filter((n) => n.startsWith("(")).flatMap((g) => readdirSync(`${app}/${g}`));
  for (const seg of daisyRedirectSegments) assert.equal([...names, ...grouped].includes(seg) || existsSync(`${app}/${seg}`), false, seg);
});
