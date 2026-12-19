import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { settingsHref, studentCount } from "./links.ts";

test("the settings link comes from the site in the course address and nothing else", () => {
  assert.equal(settingsHref(" https://school.instructure.com/courses/42/assignments "), "https://school.instructure.com/profile/settings");
  for (const bad of ["", "school.instructure.com/courses/1", "http://school.instructure.com", "https://localhost/courses/1", "https://127.0.0.1/courses/1", "https://foo.internal/courses/1", "https://a.local/", "javascript:alert(1)", "https://u:p@school.instructure.com/", "https://school.instructure.com:8443/"]) {
    assert.equal(settingsHref(bad), null, bad);
  }
});

test("the proof line counts students, and says nothing when Canvas gave no count", () => {
  assert.equal(studentCount(96), ", 96 students");
  assert.equal(studentCount(1), ", 1 student");
  assert.equal(studentCount(0), ", 0 students");
  assert.equal(studentCount(null), "");
});
