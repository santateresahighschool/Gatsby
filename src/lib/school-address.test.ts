import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { RESERVED_SLUGS, addressUrl, appLabel, cookieDomain, guessSchoolName, isValidSlug, parseHost, slugAlternatives, suggestSlug } from "./school-address.ts";

test("a slug is 2 to 20 lowercase letters, digits and single inner hyphens", () => {
  for (const ok of ["sths", "lhs", "ab", "a1", "santa-teresa", "a".repeat(20), "mv-2"]) assert.equal(isValidSlug(ok), true, ok);
  for (const bad of ["", "a", "a".repeat(21), "Sths", "-sths", "sths-", "a--b", "a.b", "a b", "sths_", "école"]) assert.equal(isValidSlug(bad), false, bad);
});

test("reserved words are not schools", () => {
  for (const word of ["www", "app", "api", "admin", "daisy", "mail"]) assert.equal(isValidSlug(word), false, word);
});

test("the reserved list matches the database's", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20270108100000_school_subdomains.sql", import.meta.url), "utf8");
  const list = sql.match(/array\[([^\]]*)\]/)![1].match(/'([^']+)'/g)!.map((w) => w.slice(1, -1));
  assert.deepEqual([...RESERVED_SLUGS].sort(), [...list].sort());
});

test("a suggestion is the initials of the name", () => {
  assert.equal(suggestSlug("Lincoln High School"), "lhs");
  assert.equal(suggestSlug("Santa Teresa High School"), "sths");
  assert.equal(suggestSlug("  Lincoln   High "), "lh");
  assert.equal(suggestSlug("Lincoln"), "linc");
  assert.equal(suggestSlug("Ünïversity Prep"), "up");
  assert.equal(suggestSlug(""), "school2");
  assert.equal(suggestSlug("W W W"), "www2");
  assert.ok(isValidSlug(suggestSlug("A Very Long Named Academy For The Arts And Sciences Of Everywhere")));
});

test("the host decides apex, school, unknown or neither", () => {
  assert.deepEqual(parseHost("ourgatsby.com", "ourgatsby.com"), { kind: "apex" });
  assert.deepEqual(parseHost("www.ourgatsby.com", "ourgatsby.com"), { kind: "apex" });
  assert.deepEqual(parseHost("SthS.ourgatsby.com", "ourgatsby.com"), { kind: "school", slug: "sths" });
  assert.deepEqual(parseHost("lhs.ourgatsby.com:443", "ourgatsby.com"), { kind: "school", slug: "lhs" });
  assert.deepEqual(parseHost("admin.ourgatsby.com", "ourgatsby.com"), { kind: "unknown" });
  assert.deepEqual(parseHost("a.b.ourgatsby.com", "ourgatsby.com"), { kind: "unknown" });
  assert.deepEqual(parseHost("x.ourgatsby.com.evil.test", "ourgatsby.com"), { kind: "other" });
  assert.deepEqual(parseHost("notourgatsby.com", "ourgatsby.com"), { kind: "other" });
  assert.deepEqual(parseHost("gatsby-git-x.vercel.app", "ourgatsby.com"), { kind: "other" });
});

test("local dev reads the slug off <slug>.localhost and keeps the port", () => {
  assert.deepEqual(parseHost("lhs.localhost:3108", "localhost"), { kind: "school", slug: "lhs" });
  assert.deepEqual(parseHost("localhost:3108", "localhost"), { kind: "apex" });
  assert.equal(addressUrl("localhost:3108", "localhost", "sths", "/teacher"), "http://sths.localhost:3108/teacher");
});

test("with no root domain the app is one site", () => {
  assert.deepEqual(parseHost("sths.localhost:3108", null), { kind: "other" });
  assert.deepEqual(parseHost(null, "ourgatsby.com"), { kind: "other" });
});

test("addresses are built on the current protocol and port", () => {
  assert.equal(addressUrl("ourgatsby.com", "ourgatsby.com", "lhs", "/shifts"), "https://lhs.ourgatsby.com/shifts");
  assert.equal(addressUrl("lhs.ourgatsby.com", "ourgatsby.com", null, "/sign-in", "https"), "https://ourgatsby.com/sign-in");
});

test("production cookies span subdomains and local ones do not", () => {
  assert.equal(cookieDomain("ourgatsby.com"), ".ourgatsby.com");
  assert.equal(cookieDomain("localhost"), undefined);
  assert.equal(cookieDomain(null), undefined);
  assert.equal(cookieDomain("ourgatsby.com", "sths.ourgatsby.com"), ".ourgatsby.com");
  assert.equal(cookieDomain("ourgatsby.com", "gatsby-git-x.vercel.app"), undefined);
  assert.equal(addressUrl("a:@evil.com", "ourgatsby.com", "sths", "/x", "javascript"), "https://sths.ourgatsby.com/x");
});

test("a school's name is guessed from its email domain, or not at all", () => {
  assert.equal(guessSchoolName("lincolnhs.org"), "Lincoln High School");
  assert.equal(guessSchoolName("mail.lincolnhs.org"), "Lincoln High School");
  assert.equal(guessSchoolName("lincoln-ms.net"), "Lincoln Middle School");
  assert.equal(guessSchoolName("lincoln.k12.ca.us"), "Lincoln");
  assert.equal(guessSchoolName("stanford.edu"), "Stanford");
  assert.equal(guessSchoolName("williams.org"), "Williams");
  assert.equal(guessSchoolName("jones.edu"), "Jones");
  assert.equal(guessSchoolName("lincolnjhs.org"), "Lincoln Junior High School");
  assert.equal(guessSchoolName("hs.org"), "");
  assert.equal(guessSchoolName("a1.org"), "");
  assert.equal(guessSchoolName(""), "");
});

test("a Home Screen label keeps a short school name and shortens a long one to its address", () => {
  assert.equal(appLabel("Lincoln High", "lhs"), "Lincoln High");
  assert.equal(appLabel("Lincoln High School", "lhs"), "LHS");
  assert.equal(appLabel("  ", "lhs"), "LHS");
  assert.equal(appLabel(null, "lhs"), "LHS");
});

test("a taken address offers the name's first word, then numbered versions, all valid", () => {
  assert.deepEqual(slugAlternatives("lhs", "Lincoln High School"), ["lincoln", "lhs2", "lhs3", "lhs4", "lhs5"]);
  assert.deepEqual(slugAlternatives("th", "The Hills"), ["th2", "th3", "th4", "th5"]);
  assert.deepEqual(slugAlternatives("lhs2", "Lincoln High School"), ["lincoln", "lhs3", "lhs4", "lhs5"]);
  assert.ok(slugAlternatives("a".repeat(20), "").every((s) => isValidSlug(s) && s.length <= 20));
  assert.deepEqual(slugAlternatives("www", ""), ["www2", "www3", "www4", "www5"]);
  assert.deepEqual(slugAlternatives("lincoln", "Lincoln High School").slice(0, 2), ["lincoln2", "lincoln3"]);
});
