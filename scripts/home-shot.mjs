// Photographs the real console and kiosk over made-up data (src/app/dev) for the front page.
// Usage: npm run dev, then node scripts/home-shot.mjs [base]. Writes public/home/*.png.
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = (process.argv[2] ?? process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
const out = "public/home";

// [file, dev path, path the console thinks it is on, viewport]
const shots = [
  ["console", "/dev/console?v=signups", "/teacher/signups", { width: 1280, height: 760 }],
  ["review", "/dev/console?v=review", "/teacher/review", { width: 1280, height: 760 }],
  ["calendar", "/dev/console?v=calendar", "/teacher/calendar", { width: 1280, height: 760 }],
  ["students", "/dev/console?v=students", "/teacher/students", { width: 1280, height: 760 }],
  ["kiosk", "/dev/kiosk", null, { width: 1180, height: 820 }],
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
for (const [name, path, as, viewport] of shots) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await page.goto(base + path, { waitUntil: "networkidle" });
  if (as) await page.evaluate((p) => history.replaceState(null, "", p), as);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.close();
  console.log(`${out}/${name}.png`);
}
await browser.close();
