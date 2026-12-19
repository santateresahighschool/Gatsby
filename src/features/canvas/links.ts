// Pure, browser-safe links for the Canvas walkthrough. The server still checks the address before calling it (check.ts).

// A Canvas site is a public https hostname: no IP literal, no single-label or internal name, no port or login in the address.
export function publicHost(host: string): boolean {
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":")) return false;
  return !/(^|\.)(localhost|local|internal|lan|home|corp|intranet)$/.test(host) && !host.split(".").includes("");
}

// The docs section that explains why Gatsby asks for a token (ADR 0066).
export const WHY_TOKEN_HREF = "/docs/connect-canvas#why-a-token";

export const TOKENS_OFF_MAIL = "mailto:hello@antiwhisper.com?subject=Canvas%20grade%20file%20instead%20of%20a%20token";

// The Canvas settings page of the site an adviser typed in their course address, or null until the address names a site.
export function settingsHref(address: string): string | null {
  try {
    const u = new URL(address.trim());
    const host = u.hostname.replace(/\.+$/, "");
    if (u.protocol !== "https:" || u.port || u.username || !publicHost(host)) return null;
    return `https://${host}/profile/settings`;
  } catch {
    return null;
  }
}

export function studentCount(n: number | null): string {
  return n === null ? "" : `, ${n} ${n === 1 ? "student" : "students"}`;
}
