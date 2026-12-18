import { readdirSync, readFileSync } from "node:fs";
const dir = new URL("../docs/adr/", import.meta.url);
const index = readFileSync(new URL("README.md", dir), "utf8");
const missing = readdirSync(dir).filter((f) => /^\d{4}-.*\.md$/.test(f) && !index.includes(`(${f})`));
if (missing.length) { console.error("ADRs missing from docs/adr/README.md:", missing.join(", ")); process.exit(1); }
console.log("ADR index ok");
