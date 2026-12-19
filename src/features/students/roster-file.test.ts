import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { decode, unreadable } from "./roster-file.ts";

test("a real list is readable, with or without a BOM and with a bracket in a name", () => {
  assert.equal(unreadable("Name,Email\nAna,ana@x.org"), null);
  assert.equal(unreadable("﻿Name;E-mail\r\nAna;ana@x.org"), null);
  assert.equal(unreadable("[Ana] Ruiz,ana@x.org"), null);
  assert.equal(unreadable("Pickering,Ana,ana@x.org"), null);
});

test("an Excel workbook is named and told how to save as CSV", () => {
  assert.match(unreadable("PK\u0003\u0004\u0014\u0000\u0006\u0000") ?? "", /Excel file.*Save As > CSV/);
});

test("empty and whitespace-only files are refused", () => {
  assert.match(unreadable("") ?? "", /empty/);
  assert.match(unreadable(" \n\t\r\n") ?? "", /empty/);
});

test("binary text with NUL or replacement characters is refused", () => {
  assert.match(unreadable("Name\u0000Email") ?? "", /not a text list/);
  assert.match(unreadable("Name,Email\n���") ?? "", /not a text list/);
});

test("PDF and JSON are refused with their own words", () => {
  assert.match(unreadable("%PDF-1.7 stuff") ?? "", /PDF/);
  assert.match(unreadable('[{"name":"Ana","email":"ana@x.org"}]') ?? "", /JSON/);
  assert.match(unreadable('{\n  "students": []}') ?? "", /JSON/);
});

test("a Windows-1252 CSV keeps its accents instead of reading as binary", () => {
  const text = decode(new Uint8Array([...Buffer.from("Name,Email\nJos"), 0xe9, ...Buffer.from(" Ruiz,jose@x.org")]));
  assert.equal(text, "Name,Email\nJosé Ruiz,jose@x.org");
  assert.equal(unreadable(text), null);
  assert.equal(decode(new Uint8Array(Buffer.from("Name\nJosé"))), "Name\nJosé");
});
