// A school's address (ADR 0055): its app lives at <slug>.<root domain>. Pure rules for the slug and for reading a
// request's host, shared by the proxy, the server and the start form. The reserved list mirrors reserved_school_slug in
// supabase/migrations/20270108100000_school_subdomains.sql, and a test keeps the two equal.

export const RESERVED_SLUGS = [
  "www", "app", "api", "admin", "daisy", "gatsby", "ourgatsby", "mail", "email", "smtp", "imap", "pop", "ftp", "ssh",
  "git", "vpn", "ns", "ns1", "ns2", "dns", "cdn", "static", "assets", "media", "img", "status", "help", "support",
  "docs", "blog", "dev", "test", "staging", "demo", "preview", "beta", "auth", "login", "signin", "sign-in", "signup",
  "start", "pricing", "guides", "privacy", "terms", "billing", "dashboard", "console", "root", "localhost", "schools",
  "school", "hello", "info", "noreply", "resend", "supabase", "vercel",
];

// Lowercase letters, digits and single hyphens, 2 to 20 characters, no hyphen at either end, not reserved.
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,18}[a-z0-9]$/.test(slug) && !slug.includes("--") && !RESERVED_SLUGS.includes(slug);
}

// Initials of the words in a name, so "Lincoln High School" is lhs. One word falls back to its first four
// letters. The database makes the final pick unique; this is what the start form fills in.
export function suggestSlug(name: string): string {
  const words = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
  let base = words.map((w) => w[0]).join("");
  if (base.length < 2) base = words.join("").slice(0, 4);
  base = (base.length < 2 ? "school" : base).slice(0, 17);
  for (let n = 2; !isValidSlug(base) ; n++) base = base.replace(/\d+$/, "") + n;
  return base;
}

// Other addresses worth trying when this one is taken: the name's first word when it is long enough to mean something, then
// the address with a number. Each is a valid slug; the form asks the database which of them is free.
export function slugAlternatives(slug: string, name = ""): string[] {
  const first = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g)?.[0] ?? "";
  const base = slug.replace(/\d+$/, "");
  const numbered = [2, 3, 4, 5].map((n) => base.slice(0, 20 - String(n).length).replace(/-$/, "") + n);
  return [...new Set([first.length >= 4 ? first.slice(0, 20) : "", ...numbered])].filter((s) => s !== slug && isValidSlug(s));
}

const KINDS: Record<string, string> = { hs: "High School", ms: "Middle School", es: "Elementary School", jhs: "Junior High School" };

// A placeholder guess at a school's name from its email domain: lincolnhs.org is "Lincoln High School", lincoln.k12.ca.us
// is "Lincoln". Empty when the domain says nothing useful, so the field falls back to a plain prompt. Never a value.
export function guessSchoolName(domain: string): string {
  const labels = domain.trim().toLowerCase().split(".");
  const k12 = labels.indexOf("k12");
  const label = (k12 > 0 ? labels[k12 - 1] : labels[labels.length - 2]) ?? "";
  const parts = label.split("-").filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  const joined = parts.length === 1 ? (/^(.{3,}?)(jhs|hs)$/.exec(last) ?? []) : [];
  const kind = joined[2] ?? (parts.length > 1 && KINDS[last] ? last : "");
  const stem = joined[1] ? [joined[1]] : kind ? parts.slice(0, -1) : parts;
  if (stem.join("").length < 4 || !/^[a-z0-9]+$/.test(stem.join(""))) return "";
  const title = stem.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  return kind ? `${title} ${KINDS[kind]}` : title;
}

export type Host = { kind: "school"; slug: string } | { kind: "apex" } | { kind: "unknown" } | { kind: "other" };

const splitHost = (host: string) => {
  const [name, port] = host.trim().toLowerCase().split(":");
  return { name, port: port ? `:${port}` : "" };
};

// What a Host header means. With no root domain configured (a preview deploy, a bare local run) every host is "other"
// and the app behaves as one school-less site. A name under the root that is not a valid slug (www aside) is "unknown".
export function parseHost(host: string | null | undefined, root: string | null | undefined): Host {
  if (!host || !root) return { kind: "other" };
  const { name } = splitHost(host);
  if (name === root || name === `www.${root}`) return { kind: "apex" };
  if (!name.endsWith(`.${root}`)) return { kind: "other" };
  const slug = name.slice(0, -root.length - 1);
  return isValidSlug(slug) ? { kind: "school", slug } : { kind: "unknown" };
}

// The shared session cookie covers every subdomain in production. localhost cookies stay host-only unless the
// browser accepts a domain, so dev signs in per subdomain.
// With the request's host given, a host outside the root (a stray preview alias) stays host-only, since a browser rejects a domain cookie it is not under.
export const cookieDomain = (root: string | null | undefined, host?: string | null) => {
  if (!root || root === "localhost") return undefined;
  if (host) {
    const name = host.trim().toLowerCase().split(":")[0];
    if (name !== root && !name.endsWith(`.${root}`)) return undefined;
  }
  return `.${root}`;
};

// An absolute URL on a school's subdomain, or on the apex when slug is null, keeping the current port and protocol.
export function addressUrl(currentHost: string, root: string, slug: string | null, path = "/", proto?: string | null): string {
  const { port: rawPort } = splitHost(currentHost);
  const port = /^:\d{1,5}$/.test(rawPort) ? rawPort : "";
  const scheme = proto === "http" || proto === "https" ? proto : root === "localhost" ? "http" : "https";
  return `${scheme}://${slug ? `${slug}.` : ""}${root}${port}${path}`;
}

// The label under a school's Home Screen icon (ADR 0069). iOS cuts a label past about 12 characters, so a long name
// becomes its address in capitals ("STHS"), which is how students already say it.
export function appLabel(name: string | null | undefined, slug: string): string {
  const clean = name?.trim() ?? "";
  return clean && clean.length <= 12 ? clean : slug.toUpperCase();
}
