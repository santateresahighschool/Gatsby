// What one answer from the kiosk's poll route means. Only a sign-out may reload the tablet: a 502 or an HTML error
// page from a proxy would reload it onto an error page where nothing polls, and it would never come back.
export type Verdict = "ok" | "reload" | "gone" | "fail";

export function pollVerdict(res: { status: number; ok: boolean; redirected: boolean; contentType: string | null }): Verdict {
  if (res.status === 401 || res.redirected) return "reload"; // signed out: the page itself asks for sign-in
  if (res.status === 404) return "gone"; // the shift no longer exists
  if (!res.ok || !res.contentType?.includes("json")) return "fail"; // an outage or a captive portal: keep the screen, try again
  return "ok";
}

export const verdictOf = (res: Response) =>
  pollVerdict({ status: res.status, ok: res.ok, redirected: res.redirected, contentType: res.headers.get("content-type") });
