// What went wrong with Google, so a failed attempt lands on the email-code step instead of a dead end (ADR 0029).
export type GoogleOutcome = "blocked" | "cancelled" | "failed";

type OAuthError = { error?: string | null; error_code?: string | null; error_description?: string | null };

// A Workspace for Education admin blocking the app for under-18 accounts arrives as admin_policy_enforced, or as access_denied whose description names the admin or policy.
const POLICY = /admin|policy|organi[sz]ation|institution|restricted|blocked|not (?:allowed|approved)|under[ -]?18/i;

export function googleOutcome({ error, error_code, error_description }: OAuthError): GoogleOutcome {
  const codes = `${error ?? ""} ${error_code ?? ""}`.toLowerCase();
  if (codes.includes("admin_policy_enforced") || codes.includes("org_internal")) return "blocked";
  if (codes.includes("access_denied") || codes.includes("unauthorized_client")) {
    return POLICY.test(error_description ?? "") ? "blocked" : codes.includes("access_denied") ? "cancelled" : "failed";
  }
  return "failed";
}

// The address inside Google's ID token, read without verifying it, only to prefill the email field.
export function emailFromCredential(credential: string | null | undefined): string {
  try {
    const part = String(credential ?? "").split(".")[1];
    if (!part) return "";
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    const email = String(JSON.parse(json).email ?? "").trim().toLowerCase();
    return /^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(email) ? email : "";
  } catch {
    return "";
  }
}

// The sign-in page's email step, carrying the outcome, the address when Google gave one, and where to go after.
export function fallbackUrl(outcome: GoogleOutcome, email?: string, next?: string | null): string {
  const q = new URLSearchParams();
  if (outcome !== "cancelled") q.set("google", outcome);
  if (email) q.set("email", email);
  if (next && next.startsWith("/") && !next.startsWith("//")) q.set("next", next);
  const s = q.toString();
  return s ? `/sign-in?${s}` : "/sign-in";
}

// A failed scan is the whole message, so the sign-in page opens on it instead of under a "Sign in" headline.
export function scanFailure(notice: string | null | undefined): { title: string; body: string } | null {
  const body = "Point your camera at the screen and scan again.";
  if (notice === "bad_code") return { title: "That code didn't work", body };
  if (notice === "scan") return { title: "That scan didn't go through", body };
  return null;
}

// Notices the sign-in page can open with: Google's outcomes, and a kiosk scan that failed before anyone was signed in.
export const NOTICE = {
  blocked: "Google blocked this for your school account, so sign in with a code.",
  failed: "Google didn't sign you in, so sign in with a code.",
  bad_code: "That code didn't work. Scan the screen again.",
  scan: "That scan didn't go through. Scan the screen again.",
  personal: "That was a personal address. Use your school email, or get a code by email below.",
} as const;
