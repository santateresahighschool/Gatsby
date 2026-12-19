import "server-only";
import { headers } from "next/headers";
import { clientIp } from "@/db/kiosk";
import { verifyTurnstile } from "@/lib/turnstile";

// Whether this request carries a good Turnstile token (ADR 0060); always true when the keys are not set.
export async function passedChallenge(token: string | undefined): Promise<boolean> {
  return verifyTurnstile(typeof token === "string" ? token : undefined, clientIp(await headers()));
}
