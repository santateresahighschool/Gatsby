import assert from "node:assert/strict";
import { test } from "node:test";
import type { HoursEntry } from "@/db/types";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { splitLedger } from "./ledger-terms.ts";

const row = (id: string, date: string): HoursEntry => ({
  id,
  studentId: "s",
  date,
  label: id,
  hours: 1,
});
const terms = [
  { name: "Fall 2025", starts_on: "2025-08-01" },
  { name: "Spring 2026", starts_on: "2026-01-10" },
  { name: "Fall 2026", starts_on: "2026-08-01" },
];

test("rows before the current term start are grouped under their own term, newest first", () => {
  const rows = [
    row("a", "2026-09-01"),
    row("b", "2026-02-01"),
    row("c", "2025-10-01"),
    row("d", "2026-03-01"),
  ];
  const { current, earlier } = splitLedger(rows, terms, "2026-08-01");
  assert.deepEqual(
    current.map((r) => r.id),
    ["a"],
  );
  assert.deepEqual(
    earlier.map((g) => [g.name, g.rows.map((r) => r.id)]),
    [
      ["Spring 2026", ["b", "d"]],
      ["Fall 2025", ["c"]],
    ],
  );
});

test("a row older than every term is called Earlier, and no term start keeps everything current", () => {
  assert.equal(
    splitLedger([row("a", "2020-01-01")], terms, "2026-08-01").earlier[0].name,
    "Earlier",
  );
  assert.equal(
    splitLedger([row("a", "2020-01-01")], terms, null).current.length,
    1,
  );
});
