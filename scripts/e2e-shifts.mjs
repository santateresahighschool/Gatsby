// Hot path for creating a shift: an admin makes one, it survives a reload, and a seeded student sees it on /shifts.
// Runs against a dev server on the local Supabase stack (mail is read from Mailpit; never point it at production).
// Usage: node scripts/e2e-shifts.mjs   (env BASE, MAIL, CHROMIUM_PATH)
import { chromium } from "playwright";

const base = (process.env.BASE ?? "http://localhost:3100").replace(/\/$/, "");
const mail = (process.env.MAIL ?? "http://127.0.0.1:58324").replace(/\/$/, "");
if (!/localhost|127\.0\.0\.1/.test(base) || !/localhost|127\.0\.0\.1/.test(mail)) throw new Error("e2e-shifts runs against a local stack only");

const ADMIN = "daniel.hale@sths.example";
const STUDENT = "amir.rossi@students.sths.example";
const title = `E2E shift ${Date.now().toString(36)}`;

const day = (n) => {
  const d = new Date(Date.now() + n * 864e5);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(d);
};

async function codeFor(email) {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const m = list.messages?.[0];
    if (m) {
      const full = await (await fetch(`${mail}/api/v1/message/${m.ID}`)).json();
      await fetch(`${mail}/api/v1/messages`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ IDs: [m.ID] }) });
      const code = /\b(\d{6})\b/.exec(full.Text ?? "");
      if (code) return code[1];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no sign-in code for ${email}`);
}

async function signIn(page, email) {
  await page.goto(`${base}/sign-in`);
  await page.getByLabel("School email").fill(email);
  await page.getByLabel("School email").press("Enter");
  const code = await codeFor(email);
  await page.getByLabel("Six digit code").fill(code);
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"), { timeout: 30_000 });
}

const check = (ok, what) => {
  if (!ok) throw new Error(`FAIL ${what}`);
  console.log(`ok   ${what}`);
};

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  const admin = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await signIn(admin, ADMIN);
  await admin.goto(`${base}/teacher/calendar`);
  await admin.getByRole("button", { name: "New shift" }).first().click();
  await admin.getByLabel("Shift title").fill(title);
  await admin.locator('input[type="date"]').fill(day(1));
  await admin.getByRole("button", { name: "Create shift" }).click();
  await admin.getByText(`Created ${title}`).waitFor();
  await admin.waitForLoadState("networkidle");

  // Reload: only the database can answer now.
  const seen = async () => {
    await admin.goto(`${base}/teacher/calendar`);
    if (!(await admin.getByText(title).first().isVisible().catch(() => false))) await admin.getByLabel("Next week").click();
    return admin.getByText(title).first().isVisible();
  };
  check(await seen(), "admin sees the new shift after a reload");

  // Undo reaches the database too: a second shift made and undone is gone after a reload.
  const oops = `${title} undone`;
  await admin.goto(`${base}/teacher/calendar`);
  await admin.getByRole("button", { name: "New shift" }).first().click();
  await admin.getByLabel("Shift title").fill(oops);
  await admin.locator('input[type="date"]').fill(day(1));
  await admin.getByRole("button", { name: "Create shift" }).click();
  await admin.getByText(`Created ${oops}`).waitFor();
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("button", { name: "Undo" }).click();
  await admin.getByText(`Undid: Created ${oops}`).waitFor();
  await admin.waitForTimeout(1500);
  await admin.goto(`${base}/teacher/calendar`);
  await admin.waitForLoadState("networkidle");
  if (!(await admin.getByText(title, { exact: true }).first().isVisible().catch(() => false))) await admin.getByLabel("Next week").click();
  await admin.getByText(title, { exact: true }).first().waitFor();
  check(!(await admin.getByText(oops).first().isVisible().catch(() => false)), "an undone shift stays gone after a reload");

  const student = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signIn(student, STUDENT);
  await student.goto(`${base}/shifts`);
  await student.getByText(title).first().waitFor({ timeout: 15_000 });
  check(true, "a seeded student sees it on /shifts");
} finally {
  await browser.close();
}
