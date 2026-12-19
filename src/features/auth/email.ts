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

// A corrected address when the typed one is a likely slip, otherwise null. `domains` come from the schools table, student ones first.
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
