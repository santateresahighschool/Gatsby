import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { pullStudents, sectionLabel } from "./roster.ts";

test("section names read as a period and a course", () => {
  assert.equal(sectionLabel("P-LEADERSHIP: SOCIAL & CIVIC - Y1140XX - PHAM - Period 05"), "Period 5, Leadership: social & civic");
  assert.equal(sectionLabel("Period 06"), "Period 6");
  assert.equal(sectionLabel("Advisory blue"), "Advisory blue");
});

test("pulls one row per student, with the period and a usable email", () => {
  const sections = [{ id: 1, name: "P-LEADERSHIP - X - Period 05" }, { id: 2, name: "P-LEADERSHIP - X - Period 06" }];
  const users = [
    { name: "Ada Lovelace", email: "ADA@students.example.org", enrollments: [{ course_section_id: 1, type: "StudentEnrollment" }] },
    { name: "Bo Chen", login_id: "bo@students.example.org", enrollments: [{ course_section_id: 2 }] },
    { name: "Ada Lovelace", email: "ada@students.example.org", enrollments: [{ course_section_id: 2 }] },
    { sortable_name: "Diaz, Cy", email: "not-an-email", enrollments: [] },
    { name: "  ", email: "x@y.org" },
  ];
  const r = pullStudents(users, sections);
  assert.deepEqual(r.students.map((s: { name: string; email: string; period: string }) => [s.name, s.email, s.period]), [
    ["Ada Lovelace", "ada@students.example.org", "Period 5, Leadership"],
    ["Bo Chen", "bo@students.example.org", "Period 6, Leadership"],
    ["Cy Diaz", "", ""],
  ]);
  assert.deepEqual(r.sections.map((s: { label: string; count: number }) => [s.label, s.count]), [["Period 5, Leadership", 1], ["Period 6, Leadership", 1]]);
});
