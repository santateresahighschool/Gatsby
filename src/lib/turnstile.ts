// Server side of Cloudflare Turnstile (ADR 0060). With no secret set every check passes, so local runs and tests need no keys.
const VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const turnstileEnabled = () => !!process.env.TURNSTILE_SECRET_KEY;

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

// True when the visitor's token is good. A wrong or missing token fails; Cloudflare itself being unreachable lets the visitor through, since the database throttles still hold and a school should not be locked out by someone else's outage.
export async function verifyTurnstile(token: string | undefined, ip: string, fetcher: Fetch = fetch): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== "unknown" && ip !== "0.0.0.0") body.set("remoteip", ip);
  try {
    const res = await fetcher(VERIFY, { method: "POST", body, signal: AbortSignal.timeout(4000) });
    if (res.status >= 500) return true;
    if (!res.ok) return false;
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return true;
  }
}
