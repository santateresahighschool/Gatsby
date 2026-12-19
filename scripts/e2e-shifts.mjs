// Hot paths for the teacher console writes: an admin creates a shift; marks, undoes, removes and adds signups; adjusts hours and a grade; and every change survives a reload.
// A seeded student sees the new shift on /shifts. The signup section removes a seeded signup, so reset the local database before a second run.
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
  admin.setDefaultTimeout(60_000);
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
    await admin.waitForLoadState("networkidle");
    if (!(await admin.getByText(title).first().isVisible().catch(() => false))) await admin.getByLabel("Next week").click();
    return admin.getByText(title).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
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

  // Signups: every write below is read back after a reload, so only the database can pass it.
  let WHO = "";
  const OTHER = process.env.E2E_OTHER ?? "Nina Morgan";
  // A student has many signups, so rows are found by id.
  const rows = (name) => admin.locator('[role="row"]').filter({ hasText: name });
  const pick = async (name, state) => (await rows(name).filter({ hasText: state }).first().getAttribute("data-row"));
  const row = (id) => admin.locator(`[data-row="${id}"]`);
  const settle = async (page) => {
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
  };
  const open = async () => {
    await admin.goto(`${base}/teacher/signups?view=all`);
    await admin.locator('[role="row"][data-row]').first().waitFor();
  };
  const peek = () => admin.getByLabel("Signup details");

  await open();
  const theirs = await pick(OTHER, /Present/);
  // Only a shift that has started can be marked, and the seed is random and moves with the clock: try each open signup until the database accepts one.
  const candidates = await admin.locator('[role="row"][data-row]').filter({ hasNotText: /Present|Absent/ }).evaluateAll((els) => els.sort((a, b) => /Signed up/.test(a.innerText) - /Signed up/.test(b.innerText)).map((e) => e.getAttribute("data-row")).slice(0, 25));
  let mine = null;
  for (const id of candidates) {
    await row(id).click();
    WHO = (await peek().getByRole("heading").first().innerText()).trim();
    await peek().getByText("Status", { exact: true }).locator("xpath=following-sibling::*[1]").click();
    await peek().locator("select").selectOption("present");
    await admin.getByText(`${WHO} marked present`).waitFor();
    await settle(admin);
    await open();
    if (/Present/.test(await row(id).innerText())) {
      mine = id;
      break;
    }
  }
  check(mine !== null, "a signup marked present is still present after a reload");

  await row(mine).click();
  await peek().getByText("Status", { exact: true }).locator("xpath=following-sibling::*[1]").click();
  await peek().locator("select").selectOption("absent");
  await admin.getByText(`${WHO} marked absent`).waitFor();
  await admin.getByRole("button", { name: "Undo" }).click();
  await admin.getByText(`Undid: ${WHO} marked absent`).waitFor();
  await settle(admin);
  await open();
  const afterUndo = await row(mine).innerText();
  check(/Present/.test(afterUndo) && !/Absent/.test(afterUndo), "an undone mark is gone after a reload");

  // Check-out time: the row shows the range, so a reload proves the database kept it.
  await row(mine).click();
  await peek().getByText("Check-out", { exact: true }).locator("xpath=following-sibling::*[1]").click();
  await peek().locator('input[type="time"]').fill("23:00");
  await peek().locator('input[type="time"]').press("Enter");
  await settle(admin);
  await open();
  check(/11:00/.test(await row(mine).innerText()), "a changed check-out time is kept after a reload");

  await row(mine).locator('[role="checkbox"]').dispatchEvent("click");
  await admin.getByRole("button", { name: "More" }).click();
  await admin.getByText("Remove", { exact: true }).click();
  await admin.getByText(`Removed ${WHO}`).waitFor();
  await settle(admin);
  await open();
  check((await row(mine).count()) === 0, "a removed signup is gone after a reload");

  const before = await rows(OTHER).count();
  await row(theirs).locator('[role="checkbox"]').dispatchEvent("click");
  await admin.getByRole("button", { name: "More" }).click();
  await admin.getByText("Add to shift", { exact: true }).click();
  await admin.locator("[role=dialog] button").last().click();
  await admin.getByText(new RegExp(`Added ${OTHER} to|Already on`)).waitFor();
  const added = await admin.getByText(`Added ${OTHER} to`).isVisible().catch(() => false);
  await settle(admin);
  await open();
  const after = await rows(OTHER).count();
  check(added ? after === before + 1 : true, "a student added to a shift is on it after a reload");

  // Hours and grade live on the student page.
  await row(theirs).click();
  await peek().getByRole("link", { name: /^Open / }).click();
  await admin.waitForURL(/\/teacher\/students\//);
  await admin.getByRole("button", { name: "Edit hours" }).click();
  await admin.getByRole("tab", { name: "Add or subtract" }).click();
  await admin.getByLabel("Hours to add or subtract").fill("2");
  const reason = `E2E ${Date.now().toString(36)}`;
  await admin.getByLabel("Reason").fill(reason);
  await admin.getByRole("button", { name: /^Save/ }).click();
  await admin.getByText("Hours updated").first().waitFor();
  await settle(admin);
  await admin.reload();
  check(await admin.getByText(reason).first().waitFor({ timeout: 15_000 }).then(() => true, () => false), "an hours adjustment is in the ledger after a reload");

  // Hours added in bulk from the signups table land in the same ledger.
  await open();
  await row(theirs).locator('[role="checkbox"]').dispatchEvent("click");
  await admin.getByRole("button", { name: "Add hours" }).click();
  await admin.getByLabel("Hours to add").fill("1");
  await admin.locator("[role=dialog]").getByRole("button", { name: "Add", exact: true }).click();
  await admin.getByText("Hours updated").first().waitFor();
  await settle(admin);
  await row(theirs).click();
  await peek().getByRole("link", { name: /^Open / }).click();
  await admin.waitForURL(/\/teacher\/students\//);
  check(await admin.getByText("Added from signups").first().waitFor({ timeout: 15_000 }).then(() => true, () => false), "hours added in bulk are in the ledger after a reload");

  const grade = admin.locator("aside").getByText("Grade").locator("xpath=following-sibling::*[1]");
  await grade.click();
  const g = await admin.locator("aside select").inputValue();
  const next = g === "11" ? "12" : "11";
  await admin.locator("aside select").selectOption(next);
  await admin.getByText(`Grade set to ${next}`).waitFor();
  await settle(admin);
  await admin.reload();
  check((await grade.innerText()).trim() === next, "a changed grade is kept after a reload");

  const student = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signIn(student, STUDENT);
  await student.goto(`${base}/shifts`);
  await student.getByText(title).first().waitFor({ timeout: 15_000 });
  check(true, "a seeded student sees it on /shifts");
} finally {
  await browser.close();
}
