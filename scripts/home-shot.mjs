// Photographs the real console and kiosk over made-up data (src/app/dev) for the front page.
// Usage: npm run dev, then node scripts/home-shot.mjs [base]. Writes public/home/*.png.
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = (process.argv[2] ?? process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
const out = "public/home";

// [file, dev path, path the console thinks it is on, viewport, optional clip in CSS pixels]
const shots = [
  ["console", "/dev/console?v=signups", "/teacher/signups", { width: 1280, height: 760 }],
  ["review", "/dev/console?v=review", "/teacher/review", { width: 1280, height: 760 }, { x: 498, y: 230, width: 500, height: 350 }],
  ["calendar", "/dev/console?v=calendar", "/teacher/calendar", { width: 1280, height: 760 }, { x: 688, y: 52, width: 584, height: 700 }],
  ["students", "/dev/console?v=students", "/teacher/students", { width: 1000, height: 760 }, { x: 225, y: 9, width: 775, height: 480 }],
  ["kiosk", "/dev/kiosk", null, { width: 1180, height: 820 }, { x: 290, y: 24, width: 600, height: 700 }],
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
for (const [name, path, as, viewport, clip] of shots) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await page.goto(base + path, { waitUntil: "networkidle" });
  if (as) await page.evaluate((p) => history.replaceState(null, "", p), as);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${name}.png`, clip });
  await page.close();
  console.log(`${out}/${name}.png`);
}
await browser.close();
