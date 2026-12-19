import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { parseRoster, cells, detectColumns, looksLikeHeader, buildRows, gradeOf, addressOf, nameFromEmail, hintFor } from "./roster-parse.ts";

test("first, last, email, grade headers", () => {
  const rows = parseRoster("First,Last,Email,Grade\nAna,Ruiz,ana@x.org,Grade 11\nBen,Cho,ben@x.org,12th\n");
  assert.deepEqual(rows, [
    { name: "Ana Ruiz", email: "ana@x.org", grade: "11" },
    { name: "Ben Cho", email: "ben@x.org", grade: "12" },
  ]);
});

test("tab separated text pasted from Sheets, with a BOM", () => {
  const rows = parseRoster("﻿Student Name\tStudent Email\tGrade Level\nAna Ruiz\tana@x.org\t9");
  assert.deepEqual(rows, [{ name: "Ana Ruiz", email: "ana@x.org", grade: "9" }]);
});

test("Excel semicolons and a BOM", () => {
  const rows = parseRoster("﻿Name;E-mail;Grade\r\nAna Ruiz;ana@x.org;09\r\n");
  assert.deepEqual(rows, [{ name: "Ana Ruiz", email: "ana@x.org", grade: "9" }]);
});

test("a semicolon inside quotes does not change the delimiter", () => {
  assert.deepEqual(cells('"A;B",c,d\n1,2,3'), [["A;B", "c", "d"], ["1", "2", "3"]]);
});

test("quoted comma name flips to first last", () => {
  const rows = parseRoster('Name,Email,Grade\n"Ruiz, Ana",ana@x.org,10');
  assert.equal(rows[0].name, "Ana Ruiz");
});

test("Last, First in one column of a Canvas style file", () => {
  const rows = parseRoster('Sortable Name,ID,Login ID,Email,Section\n"Ruiz, Ana",123,aruiz,ana@x.org,Period 2');
  assert.deepEqual(rows, [{ name: "Ana Ruiz", email: "ana@x.org", grade: "" }]);
});

test("no header: columns found by the @", () => {
  const rows = parseRoster("Ana Ruiz,ana@x.org,10\r\nBen Cho,ben@x.org,11\r\n");
  assert.deepEqual(rows.map((r: { name: string; email: string; grade: string }) => [r.name, r.email, r.grade]), [["Ana Ruiz", "ana@x.org", "10"], ["Ben Cho", "ben@x.org", "11"]]);
});

test("no grade column leaves the grade empty", () => {
  assert.deepEqual(parseRoster("Name,Email\nAna,ana@x.org\n\n,\n"), [{ name: "Ana", email: "ana@x.org", grade: "" }]);
});

test("Name <email>, mailto: and trailing punctuation are all one address", () => {
  assert.deepEqual(addressOf("Ana Ruiz <ana.ruiz@sths.example>"), { email: "ana.ruiz@sths.example", display: "Ana Ruiz" });
  assert.deepEqual(addressOf('"Ruiz, Ana" <ana@x.org>'), { email: "ana@x.org", display: "Ruiz, Ana" });
  assert.equal(addressOf("mailto:ana@x.org").email, "ana@x.org");
  assert.equal(addressOf("<ana@x.org>,").email, "ana@x.org");
  assert.equal(addressOf("ana@x.org.").email, "ana@x.org");
  assert.deepEqual(addressOf("Ana Ruiz"), { email: "Ana Ruiz", display: "" });
});

test("a pasted Gmail style list: the display name fills a blank name, the address is clean", () => {
  const rows = parseRoster("Ana Ruiz <ana@x.org>\nBen Cho <ben@x.org>\n");
  assert.deepEqual(rows, [{ name: "Ana Ruiz", email: "ana@x.org", grade: "" }, { name: "Ben Cho", email: "ben@x.org", grade: "" }]);
  const withName = parseRoster("Name,Email\nAna R,mailto:ana@x.org\n,Ben Cho <ben@x.org>");
  assert.deepEqual(withName.map((r: { name: string; email: string }) => [r.name, r.email]), [["Ana R", "ana@x.org"], ["Ben Cho", "ben@x.org"]]);
});

test("an emails-only list gets names from the addresses", () => {
  assert.deepEqual(parseRoster("ana.ruiz@sths.example\nben_cho27@sths.example\n"), [
    { name: "Ana Ruiz", email: "ana.ruiz@sths.example", grade: "" },
    { name: "Ben Cho", email: "ben_cho27@sths.example", grade: "" },
  ]);
  assert.equal(parseRoster("Email\nana.ruiz@sths.example")[0].name, "Ana Ruiz");
  assert.equal(nameFromEmail("not an email"), "");
});

test("a mapped name column that is blank for a row is left blank, not made up", () => {
  assert.equal(buildRows([["", "a@x.org"]], ["name", "email"])[0].name, "");
});

test("a names-only list has no heading row, a labelled or address-bearing one does", () => {
  assert.equal(looksLikeHeader(["Ana Ruiz"], [["Ben Cho"], ["Cy Lee"]]), false);
  assert.equal(looksLikeHeader(["Name"], [["Ana Ruiz"]]), true);
  assert.equal(looksLikeHeader(["Student", "Mail Address"], [["Ana", "ana@x.org"]]), true);
  assert.equal(looksLikeHeader(["Idris Elba"], [["Ben Cho"]]), false);
  assert.equal(looksLikeHeader(["Ana Ruiz", "Ana Ruiz <a@x.org>"]), false);
});

test("hintFor: no email column asks for one when something looks like an address, else says there are none", () => {
  assert.equal(hintFor(["name", "email"], []), null);
  assert.equal(hintFor(["name", null], [["Ana", "ana@x.org"]]), "Pick the email column.");
  assert.match(hintFor(["name"], [["Ana Ruiz"], ["Ben Cho"]]) ?? "", /^No email addresses found\. Gatsby adds students by school email\.$/);
});

test("a stray empty column and an id column are not mistaken for a name", () => {
  const rows = parseRoster("Student ID,,First Name,Last Name,Email\n1001,,Ana,Ruiz,ana@x.org");
  assert.deepEqual(rows, [{ name: "Ana Ruiz", email: "ana@x.org", grade: "" }]);
});

test("empty text", () => assert.deepEqual(parseRoster("  "), []));

test("grade words and padded numbers", () => {
  assert.deepEqual(["Freshman", "09", "Gr 10", "Senior", "2027", ""].map(gradeOf), ["9", "9", "10", "12", "2027", ""]);
});

test("looksLikeHeader: an address in the first row means data", () => {
  assert.equal(looksLikeHeader(["Name", "Email"]), true);
  assert.equal(looksLikeHeader(["Ana", "ana@x.org"]), false);
});

test("detectColumns: exact headers are confident, one verdict per column", () => {
  const d = detectColumns(["Student ID", "First Name", "Last Name", "Email Address", "Grade Level", "Period", "Notes"], [["1", "Ana", "Ruiz", "a@x.org", "9", "2", "hi"]]);
  assert.deepEqual(d.map((x: { field: string | null }) => x.field), ["id", "first", "last", "email", "grade", "period", null]);
  assert.ok(d.slice(0, 6).every((x: { confidence: number }) => x.confidence >= 0.9));
  assert.ok(d[6].confidence < 0.5);
});

test("detectColumns: unlabeled columns are read from the cells, with lower confidence", () => {
  const d = detectColumns(null, [["Ana Ruiz", "a@x.org", "10"], ["Ben Cho", "b@x.org", "11"]]);
  assert.deepEqual(d.map((x: { field: string | null }) => x.field), ["name", "email", "grade"]);
  assert.ok(d.every((x: { confidence: number }) => x.confidence < 0.9));
});

test("detectColumns: loose headers, and a second full-name column is dropped", () => {
  const d = detectColumns(["Student E-mail", "Full Name", "Display Name"], [["a@x.org", "Ana Ruiz", "Ana"]]);
  assert.deepEqual(d.map((x: { field: string | null }) => x.field), ["email", "name", null]);
});

test("detectColumns: first and last win over a full-name column", () => {
  const d = detectColumns(["Name", "First", "Last", "Email"], [["Ana Ruiz", "Ana", "Ruiz", "a@x.org"]]);
  assert.deepEqual(d.map((x: { field: string | null }) => x.field), [null, "first", "last", "email"]);
});

test("buildRows follows an edited mapping", () => {
  assert.deepEqual(buildRows([["a@x.org", "Ruiz, Ana"]], ["email", "name"]), [{ name: "Ana Ruiz", email: "a@x.org", grade: "" }]);
});

test("a 1,000 row file reads in one go", () => {
  const body = Array.from({ length: 1000 }, (_, i) => `Kid ${i},k${i}@x.org`).join("\n");
  assert.equal(parseRoster(`Name,Email\n${body}`).length, 1000);
});

test("headerless first and last name columns pair up, and a Class course column is not a grade", () => {
  const d = detectColumns(null, [["Ana", "Ruiz", "a@x.org"], ["Ben", "Cho", "b@x.org"]]);
  assert.deepEqual(d.map((x: { field: string | null }) => x.field), ["first", "last", "email"]);
  assert.equal(detectColumns(["Class", "Email"], [["Biology", "a@x.org"]])[0].field, null);
});

test("a SignUp.com style report: one line per signup, hours add up per address", () => {
  const rows = parseRoster("Name,Email,Grade,Hours,Group\nAna Ruiz,ana@x.org,10,2,Exec\nBen Cho,ben@x.org,11,1.5,\nAna Ruiz,ana@x.org,10,3 hrs,Exec\n");
  assert.deepEqual(rows, [
    { name: "Ana Ruiz", email: "ana@x.org", grade: "10", hours: "5" },
    { name: "Ben Cho", email: "ben@x.org", grade: "11", hours: "1.5" },
  ]);
});

test("period and group columns are recognised and never become a name or grade", () => {
  const d = detectColumns(["Name", "Email", "Period", "Table Group"], [["Ana Ruiz", "ana@x.org", "5", "A"]]);
  assert.deepEqual(d.map((x: { field: string | null }) => x.field), ["name", "email", "period", "group"]);
});

test("a parent or guardian column is never mapped, whatever else its heading says", () => {
  const d = detectColumns(["Student", "Parent Email", "Guardian Name", "Mom's Email", "ParentEmail", "Emergency Contact", "Grade"], [["Ana Ruiz", "p@gmail.com", "Rosa Ruiz", "m@gmail.com", "q@gmail.com", "555", "10"]]);
  assert.deepEqual(d.map((x: { field: string | null }) => x.field), ["name", null, null, null, null, null, "grade"]);
  assert.ok(d.every((x: { field: string | null; confidence: number }) => x.field !== null || x.confidence === 1 || x.confidence === 0.2));
});

test("a student email beside a parent email keeps the student's", () => {
  const rows = parseRoster("Student,Email,Parent Email\nAna Ruiz,ana@sths.example,mom@gmail.com");
  assert.deepEqual(rows, [{ name: "Ana Ruiz", email: "ana@sths.example", grade: "" }]);
});

test("an unquoted Ruiz, Ana shifts the columns; the addresses and names are still found", () => {
  const rows = parseRoster("Name,Email,Grade\nRuiz, Ana,ana@sths.example,10\nCho, Ben,ben@sths.example,11\n");
  assert.deepEqual(rows, [
    { name: "Ana Ruiz", email: "ana@sths.example", grade: "10" },
    { name: "Ben Cho", email: "ben@sths.example", grade: "11" },
  ]);
});

test("realign leaves a healthy file and a file with no addresses alone", () => {
  const ok = detectColumns(["Name", "Email"], [["Ana", "a@x.org"], ["Ben", "b@x.org"]]);
  assert.deepEqual(ok.map((x: { field: string | null }) => x.field), ["name", "email"]);
  const none = detectColumns(["Name", "Email"], [["Ana", "ana"], ["Ben", "ben"]]);
  assert.deepEqual(none.map((x: { field: string | null }) => x.field), ["name", "email"]);
});
