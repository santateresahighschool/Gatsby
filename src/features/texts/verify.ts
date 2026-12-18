import { createHmac, timingSafeEqual } from "node:crypto";

// Textbelt signs timestamp + raw body with the API key (HMAC SHA-256, hex) and sends both in headers.
export function verifyReply(o: { key: string; timestamp: string; signature: string; body: string; now?: Date; toleranceSec?: number }) {
  const ts = Number(o.timestamp);
  const nowSec = (o.now ?? new Date()).getTime() / 1000;
  if (!o.key || !o.signature || !Number.isFinite(ts) || Math.abs(nowSec - ts) > (o.toleranceSec ?? 900)) return false;
  const mine = Buffer.from(createHmac("sha256", o.key).update(o.timestamp + o.body).digest("hex"));
  const given = Buffer.from(o.signature);
  return mine.length === given.length && timingSafeEqual(mine, given);
}
