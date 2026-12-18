// Screenshots every route from a running app, including the open sheets, dialogs, peek and selection states.
// Usage: node scripts/screenshots.mjs [base] [outDir]   (or env BASE, OUT, CHROMIUM_PATH)
import { mkdir } from "node:fs/promises";
import { chromium, devices } from "playwright";

const base = (process.argv[2] ?? process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
const out = process.argv[3] ?? process.env.OUT ?? "/tmp/gatsby-shots";

const phone = { ...devices["iPhone 15"], viewport: { width: 390, height: 844 } };
const kioskView = { viewport: { width: 1180, height: 820 } };
const desktop = { viewport: { width: 1280, height: 800 } };

const keys = async (page, ...list) => {
  for (const k of list) await page.keyboard.press(k);
  await page.waitForTimeout(350);
};

// [name, path, device, optional steps run before the shot]
const shots = [
  ["student-home", "/", phone],
  ["student-shifts", "/shifts", phone],
  ["shifts-sheet", "/shifts", phone, (p) => p.locator("main button").first().click()],
  ["student-hours", "/hours", phone],
  ["hours-wrong-sheet", "/hours", phone, (p) => p.locator("main button", { hasText: "Library tutoring" }).click()],
  ["student-leaderboard", "/leaderboard", phone],
  ["student-check-in", "/check-in", phone],
  ["student-check-out", "/check-in?out=1", phone],
  ["kiosk", "/kiosk", kioskView],
  ["teacher-home", "/teacher", desktop],
  ["teacher-signups", "/teacher/signups", desktop],
  ["teacher-signups-missing", "/teacher/signups?view=missing", desktop],
  ["teacher-signups-board", "/teacher/signups?layout=board", desktop],
  ["teacher-signups-peek", "/teacher/signups", desktop, (p) => keys(p, "j", "Space")],
  ["teacher-signups-selected", "/teacher/signups", desktop, (p) => keys(p, "j", "x", "j", "x", "j", "x")],
  ["teacher-signups-hours-dialog", "/teacher/signups", desktop, async (p) => {
    await keys(p, "j", "x", "j", "x");
    await p.getByRole("button", { name: "Add hours" }).click();
    await p.waitForTimeout(350);
  }],
  ["teacher-calendar", "/teacher/calendar", desktop],
  ["teacher-calendar-create", "/teacher/calendar", desktop, (p) => keys(p, "c")],
  ["teacher-students", "/teacher/students", desktop],
  ["teacher-students-behind", "/teacher/students?view=behind-pace", desktop],
  ["teacher-student-detail", "/teacher/students/st-jordan", desktop],
  ["teacher-edit-hours", "/teacher/students/st-jordan", desktop, async (p) => {
    await p.getByRole("button", { name: "Edit hours" }).click();
    await p.waitForTimeout(350);
  }],
  ["teacher-review", "/teacher/review", desktop],
  ["teacher-review-grid", "/teacher/review?mode=grid", desktop],
  ["teacher-palette", "/teacher", desktop, (p) => keys(p, "Meta+k")],
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const only = process.env.ONLY?.split(",");

for (const [name, path, opts, steps] of shots) {
  if (only && !only.includes(name)) continue;
  const context = await browser.newContext(opts);
  const page = await context.newPage();
  try {
    await page.goto(base + path);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    if (steps) await steps(page);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`ok   ${name}`);
  } catch (err) {
    console.error(`FAIL ${name} (${path}): ${err.message.split("\n")[0]}`);
  } finally {
    await context.close();
  }
}

await browser.close();
console.log(`done -> ${out}`);
