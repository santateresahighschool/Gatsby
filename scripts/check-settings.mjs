// Fails when the TS settings registry and the SQL allowlist drift apart (ADR 0025).
import { readFileSync } from "node:fs";

const sqlUrl = new URL("../supabase/migrations/20261222100000_school_settings.sql", import.meta.url);
const sql = readFileSync(sqlUrl, "utf8");
const block = sql.match(/-- allowlist:begin\n([\s\S]*?)-- allowlist:end/);
if (!block) { console.error("No -- allowlist:begin/end block in the settings migration."); process.exit(1); }

const errors = [];
const num = (s) => (s === "null" ? null : Number(s));
const rows = new Map();
for (const raw of block[1].split("\n")) {
  const line = raw.trim().replace(/,$/, "");
  if (!line) continue;
  const m = line
    .replace(/::\w+(\[\])?/g, "")
    .match(/^\('([^']+)',\s*'(json|column)',\s*(null|'[^']*'),\s*'(bool|int|num|select)',\s*(null|[\d.]+),\s*(null|[\d.]+),\s*(null|array\[[^\]]*\]),\s*'(.*)'\)$/);
  if (!m) { errors.push(`unparseable SQL allowlist row: ${line}`); continue; }
  const [, id, storage, col, kind, lo, hi, opts, dflt] = m;
  let def;
  try { def = JSON.parse(dflt); } catch { errors.push(`${id}: SQL default is not valid json: ${dflt}`); continue; }
  rows.set(id, {
    storage, col: col === "null" ? null : col.slice(1, -1), kind, lo: num(lo), hi: num(hi),
    opts: opts === "null" ? null : [...opts.matchAll(/'([^']*)'/g)].map((x) => x[1]), def,
  });
}

const { REGISTRY } = await import("../src/features/settings/registry.ts");
const writable = REGISTRY.filter((e) => e.kind === "setting" && e.control.type !== "readonly");
const reg = new Map(writable.map((e) => [e.id, e]));

for (const id of reg.keys()) if (!rows.has(id)) errors.push(`${id}: in registry, missing from SQL allowlist`);
for (const id of rows.keys()) if (!reg.has(id)) errors.push(`${id}: in SQL allowlist, missing from registry (or readonly there)`);

const kindFor = (c) =>
  c.type === "toggle" ? "bool" : c.type === "select" ? "select" : c.type === "time" ? "int" : c.type === "number" ? (c.int ? "int" : "num") : null;

for (const [id, e] of reg) {
  const r = rows.get(id);
  if (!r) continue;
  const c = e.control;
  const col = "column" in e.store ? e.store.column : null;
  const key = "json" in e.store ? e.store.json : null;
  if (r.storage === "column") {
    if (col === null) errors.push(`${id}: SQL stores in column ${r.col}, registry stores in json`);
    else if (col !== r.col) errors.push(`${id}: column is ${col} in registry, ${r.col} in SQL`);
  } else {
    if (col !== null) errors.push(`${id}: SQL stores in json, registry stores in column ${col}`);
    else if (key !== id) errors.push(`${id}: json store key is "${key}", must equal the id`);
  }
  const k = kindFor(c);
  if (k !== r.kind) errors.push(`${id}: control ${c.type}${c.int ? " (int)" : ""} implies kind ${k}, SQL says ${r.kind}`);
  if (c.type === "number" || c.type === "time") {
    if (c.min !== r.lo) errors.push(`${id}: min is ${c.min} in registry, lo is ${r.lo} in SQL`);
    if (c.max !== r.hi) errors.push(`${id}: max is ${c.max} in registry, hi is ${r.hi} in SQL`);
  } else if (r.lo !== null || r.hi !== null) {
    errors.push(`${id}: SQL has lo/hi but the registry control has no range`);
  }
  if (c.type === "select") {
    const a = c.options.map((o) => o.value);
    if (!r.opts || JSON.stringify(a) !== JSON.stringify(r.opts)) errors.push(`${id}: options are [${a}] in registry, [${r.opts ?? ""}] in SQL`);
  } else if (r.opts) {
    errors.push(`${id}: SQL has options but the registry control is not a select`);
  }
  if (JSON.stringify(e.default) !== JSON.stringify(r.def)) errors.push(`${id}: default is ${JSON.stringify(e.default)} in registry, ${JSON.stringify(r.def)} in SQL`);
}

if (errors.length) {
  console.error(`Settings registry does not match SQL allowlist (${errors.length}):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`Settings registry matches SQL allowlist (${rows.size})`);
