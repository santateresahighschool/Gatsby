// ADR 0055: sths.ourgatsby.com served Daisy before it became Gatsby's Santa Teresa school, and flyer QR codes, PDF footers and subscribed
// calendar feeds still point at Daisy's paths there. On that one address these first path segments go to Daisy, so those links keep working.
// None of them is a Gatsby route; a test keeps it so.
const DAISY_HOST = "ourdaisy.com";
const DAISY_SLUG = "sths";
const DAISY_SEGMENTS = [
  "account", "accounts", "clubs", "faq", "forms", "fundraiser", "how-to", "my-rpos", "paperwork", "renew", "rpo", "share", "transfer",
  "activation-form-2026-27.pdf", "fundraiser-form-2026-27.pdf", "rpo-form-2026-27.pdf", "transfer-form-2026-27.pdf",
];

export const daisyRedirectSegments: readonly string[] = DAISY_SEGMENTS;

// Where a request on a school's address should go in Daisy, or null when Gatsby owns it.
export function daisyRedirect(slug: string, pathname: string, search: string): string | null {
  if (slug !== DAISY_SLUG) return null;
  const first = pathname.split("/")[1];
  return DAISY_SEGMENTS.includes(first) ? `https://${DAISY_HOST}${pathname}${search}` : null;
}
