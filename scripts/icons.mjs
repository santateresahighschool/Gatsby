// Draws the favicon and app icons from the mark in src/ui/wordmark.tsx. Usage: node scripts/icons.mjs. Writes public/*.png, favicon.ico and icon.svg.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const src = await readFile(new URL("../src/ui/wordmark.tsx", import.meta.url), "utf8");
const half = src.match(/const HALF = "([^"]+)"/)[1];
const W = 2000; // the mark's width in its own units; it is 1254 tall, centered on 0,0

// margin is the share of the square left empty on each side of the mark's wider edge.
function svg(margin, { bg = "#fff", dark = false } = {}) {
  const s = Math.round(W / (1 - 2 * margin));
  const style = dark ? "<style>path{fill:#000}@media (prefers-color-scheme:dark){path{fill:#fff}}</style>" : "";
  const fill = bg ? `<rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-s / 2} ${-s / 2} ${s} ${s}">${style}${fill}<path transform="matrix(0.1 0 0 -0.1 -1200 1200)" d="${half}"/><path transform="scale(-1 1) matrix(0.1 0 0 -0.1 -1200 1200)" d="${half}"/></svg>`;
}

const png = (margin, size) => sharp(Buffer.from(svg(margin))).resize(size, size).flatten({ background: "#fff" }).png().toBuffer();
const out = (f) => new URL(`../public/${f}`, import.meta.url);

await writeFile(out("icon.svg"), svg(0.22, { bg: null, dark: true }));
await writeFile(out("apple-touch-icon.png"), await png(0.24, 180));
await writeFile(out("icon-192.png"), await png(0.24, 192));
await writeFile(out("icon-512.png"), await png(0.24, 512));
// Maskable icons are cropped to a circle as small as 80% of the square, so the mark sits further in.
await writeFile(out("icon-maskable-512.png"), await png(0.3, 512));

// An .ico is a small header plus PNG entries.
const entries = await Promise.all([16, 32, 48].map(async (n) => [n, await png(0.22, n)]));
const head = Buffer.alloc(6 + 16 * entries.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(entries.length, 4);
let offset = head.length;
entries.forEach(([n, buf], i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(n, at);
  head.writeUInt8(n, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(buf.length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += buf.length;
});
await writeFile(out("favicon.ico"), Buffer.concat([head, ...entries.map(([, b]) => b)]));
console.log("icons written");
