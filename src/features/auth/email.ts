// Pure helpers for the email sign-in, shared by the browser and the server actions.

export const normalizeEmail = (raw: string) => raw.trim().toLowerCase().replace(/\.+$/, "");

// "Your code is 482 913" and "482-913" both become "482913", capped at six digits.
export const cleanCode = (raw: string) => raw.replace(/\D/g, "").slice(0, 6);

export const looksLikeEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(value);

function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

// Personal mailboxes whose slips ("gmial.com") are worth fixing anywhere, since they name no school.
const COMMON = ["gmail.com", "yahoo.com", "outlook.com", "icloud.com", "hotmail.com"];

// A corrected address when the typed one is a likely slip, otherwise null. `domains` are the domains of the school whose
// address this is, student ones first, and are empty on the apex: there only a mailbox typo ("gmial", ".con") gets a fix,
// so the form never names another school's domain (#36).
export function suggestEmail(raw: string, domains: readonly string[]): string | null {
  const value = normalizeEmail(raw);
  if (!value) return null;
  if (!value.includes("@")) return domains[0] && /^[a-z0-9._+-]+$/.test(value) ? `${value}@${domains[0]}` : null;
  const at = value.lastIndexOf("@");
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (!local || !domain) return null;
  if (domains.includes(domain)) return null;
  if (domain.endsWith(".con")) return `${local}@${domain.slice(0, -1)}m`;
  for (const target of domains) {
    const stem = (d: string) => d.slice(0, d.lastIndexOf("."));
    if (distance(domain, target) <= 2 || distance(stem(domain), stem(target)) <= 2) return `${local}@${target}`;
  }
  if (COMMON.includes(domain)) return null;
  // Two edits cover a transposition (gmial); the shared .com keeps short names from matching strangers.
  for (const target of COMMON) if (domain.endsWith(".com") && distance(domain, target) <= 2) return `${local}@${target}`;
  return null;
}

// True when `raw` is a full address on a student domain whose school publishes a shape (a local-part regex) and the
// local part does not fit it, which at sign-in usually means a typo. A hint only: it never blocks anyone.
export function offShape(raw: string, shapes: Readonly<Record<string, string>>): boolean {
  const value = normalizeEmail(raw);
  const at = value.lastIndexOf("@");
  const shape = at > 0 ? shapes[value.slice(at + 1)] : undefined;
  if (!shape) return false;
  try {
    return !new RegExp(shape).test(value.slice(0, at));
  } catch {
    return false; // a bad pattern in the school row turns the hint off, never sign-in
  }
}

// A same-origin path, or null. Rejects protocol-relative and absolute URLs.
export function cleanNext(next: string | null | undefined): string | null {
  if (!next || next.length > 300) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\u0000-\u001f\\]/.test(next)) return null;
  return next;
}

// Honors `next` only when the person's role may open it; `home` is where their role belongs.
export function safeNext(next: string | null | undefined, home: string): string {
  const path = cleanNext(next);
  // Starting a school is for a sign-in with no school yet, or an admin adding another; a student who followed a start link goes home.
  if (path && /^\/start(\?from=[a-z0-9-]{1,80})?$/.test(path)) return home.startsWith("/not-on-roster") || home === "/teacher" ? path : home;
  // A join link survives sign-in whatever the roster says, because opening it is how someone gets on the roster.
  if (path && /^\/join\/[A-Za-z0-9_-]+$/.test(path)) return path;
  if (!path || home.startsWith("/not-on-roster")) return home;
  if (home !== "/teacher" && /^\/(teacher|kiosk)(\/|\?|$)/.test(path)) return home;
  return path;
}

// The domains one school publishes at sign-in, student ones first, with the student shape when it has one. Empty without a school.
export function schoolDomains(row: { student_domains: string[]; staff_domains: string[]; student_email_shape: string | null } | null | undefined) {
  if (!row) return { domains: [] as string[], shapes: {} as Record<string, string> };
  const student = row.student_domains.map((d) => d.toLowerCase());
  const staff = row.staff_domains.map((d) => d.toLowerCase()).filter((d) => !student.includes(d));
  const shape = row.student_email_shape;
  return { domains: [...student, ...staff], shapes: shape ? Object.fromEntries(student.map((d) => [d, shape])) : {} };
}

// Where a signed-out visit to a page on the apex goes: sign-in, keeping the page it wanted (#49).
// A refused personal address sends the person back with ?notice=personal, so the page says why the Google account they were offered would not do.
export const signInHref = (path: string | null | undefined, notice?: "personal") => {
  const next = cleanNext(path);
  const q = [next && next !== "/" ? `next=${encodeURIComponent(next)}` : "", notice ? `notice=${notice}` : ""].filter(Boolean).join("&");
  return q ? `/sign-in?${q}` : "/sign-in";
};

// Signing out to switch accounts: sign-in opens with an empty box and forgets the address this device remembered, so the next person on a shared Chromebook never sees it.
export const switchHref = (path: string | null | undefined, notice?: "personal") => {
  const href = signInHref(path, notice);
  return `${href}${href.includes("?") ? "&" : "?"}switch=1`;
};

// What /not-on-roster says for a ?why=. Only the two codes that mean "this email has no school" get the join-or-start fork;
// anything else, a timeout included, is a failed sign-in, so nobody is invited to start a duplicate school over it.
export type RosterWhy = "fork" | "scan" | "pending" | "disabled" | "email_already_claimed" | "not_a_member" | "error";
export function rosterWhy(why: string | null | undefined): RosterWhy {
  if (!why || why === "domain_not_allowed" || why === "not_on_roster") return "fork";
  // A student with no roster row who scanned the door QR is not choosing between joining and starting a school; they need their adviser's link.
  if (why === "scan") return "scan";
  if (why === "account_disabled") return "disabled";
  if (why === "pending" || why === "disabled" || why === "email_already_claimed" || why === "not_a_member") return why;
  return "error";
}

// The sign-in heading follows what the person was doing when they were sent here (#5).
export function signInHeading(next: string | null | undefined): { title: string; sub: string } {
  const path = cleanNext(next) ?? "";
  if (/^\/start(\/|\?|$)/.test(path)) return { title: "Start your school", sub: "Use your school email, since a personal address can't start a school." };
  if (path.startsWith("/join/")) return { title: "Sign in to join your school", sub: "Use your school email." };
  if (path.startsWith("/check-in/ticket")) return { title: "Sign in to finish checking in", sub: "Your scan is saved for 10 minutes. Use your school email." };
  if (/^\/(c\/|kiosk|check-in)/.test(path)) return { title: "Sign in to check in", sub: "Use your school email." };
  return { title: "Sign in to Gatsby", sub: "Students, teachers and advisers all sign in here with their school email, even on their first visit." };
}

// Google refuses to sign in from an app's built-in browser. Other browsers (Firefox, Edge, Samsung) are fine, so this is narrower than the install hint's list.
const EMBEDDED = /FBAN|FBAV|FB_IAB|Instagram|Snapchat|Line\/|TikTok|musical_ly|Bytedance|LinkedInApp|Pinterest|Twitter|; wv\)/;
export const inAppBrowser = (ua: string): string | null => {
  if (!EMBEDDED.test(ua)) return null;
  if (/Instagram/.test(ua)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return "Facebook";
  if (/Snapchat/.test(ua)) return "Snapchat";
  if (/TikTok|musical_ly|Bytedance/.test(ua)) return "TikTok";
  return "This app";
};
