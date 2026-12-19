import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { CHECK_WORDS, pictureOf } from "./check-words.ts";

test("the pictures match the database's word pool, one for one", () => {
  const sql = readFileSync(new URL("../../../supabase/migrations/20270121103300_check_in_word.sql", import.meta.url), "utf8");
  const pool = /_check_words\(\)[\s\S]*?select array\[([^\]]+)\]/.exec(sql)?.[1].match(/'([a-z]+)'/g)?.map((w) => w.slice(1, -1)) ?? [];
  assert.equal(pool.length, 24);
  assert.deepEqual([...pool].sort(), Object.keys(CHECK_WORDS).sort());
});

test("every word has its own picture", () => {
  const pictures = Object.values(CHECK_WORDS);
  assert.equal(new Set(pictures).size, pictures.length);
  assert.equal(pictureOf("strawberry"), "🍓");
  assert.equal(pictureOf("nope"), "");
});
