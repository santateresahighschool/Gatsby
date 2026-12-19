// The operator's mailbox for things that break (ADR 0062). Silent unless OPS_ALERT_EMAIL is set, and never throws:
// an alert that fails must not become a second failure on the request it was reporting.

const HOUR = 3_600_000;
const MAX_PER_HOUR = 20;

type Seen = { sentAt: number; held: number };

// One mail per fingerprint per hour, with the held count folded into the next mail as a digest, and a flat cap so a flood of
// different errors cannot become a flood of mail. Memory only: each server instance keeps its own, so a busy deploy can mail a few times an hour, never thousands.
export function createGuard(now: () => number = Date.now) {
  const seen = new Map<string, Seen>();
  let window = { from: 0, sent: 0 };
  function admit(fingerprint: string): { send: false } | { send: true; held: number } {
    const t = now();
    if (t - window.from >= HOUR) window = { from: t, sent: 0 };
    const prev = seen.get(fingerprint);
    if (prev && t - prev.sentAt < HOUR) {
      prev.held += 1;
      return { send: false };
    }
    if (window.sent >= MAX_PER_HOUR) {
      if (prev) prev.held += 1;
      return { send: false };
    }
    if (seen.size > 200) seen.clear();
    seen.set(fingerprint, { sentAt: t, held: 0 });
    window.sent += 1;
    return { send: true, held: prev?.held ?? 0 };
  }
  // A mail that did not go out frees its slot, so the next occurrence tries again instead of staying silent for an hour.
  function release(fingerprint: string, held: number) {
    const prev = seen.get(fingerprint);
    if (prev) seen.set(fingerprint, { sentAt: -Infinity, held: held + prev.held });
    window.sent = Math.max(0, window.sent - 1);
  }
  return { admit, release };
}

const guard = createGuard();

// Sends one plain-text mail through Resend's API. Returns whether Resend accepted it.
export async function mailOperator(subject: string, text: string): Promise<boolean> {
  const to = process.env.OPS_ALERT_EMAIL;
  const key = process.env.RESEND_API_KEY;
  if (!to || !key) return false;
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  const from = process.env.OPS_ALERT_FROM || (root ? `Gatsby alerts <alerts@${root}>` : "");
  if (!from) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: to.split(",").map((s) => s.trim()).filter(Boolean), subject, text }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    // The alert path must never break the request it reports on, and the error is already in the host's logs.
    return false;
  }
}

export type Failure = { fingerprint: string; subject: string; body: string };

// Mails the operator about a failure unless the same one was mailed within the hour.
export async function alertOperator(f: Failure): Promise<void> {
  if (!process.env.OPS_ALERT_EMAIL) return;
  const verdict = guard.admit(f.fingerprint);
  if (!verdict.send) return;
  const digest = verdict.held > 0 ? `\n\n${verdict.held} more like this since the last mail.` : "";
  if (!(await mailOperator(f.subject, f.body + digest))) guard.release(f.fingerprint, verdict.held);
}
