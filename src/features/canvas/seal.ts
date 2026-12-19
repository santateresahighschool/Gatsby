import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// The Canvas token is sealed before it reaches the database (ADR 0056): AES-256-GCM under a key derived from the
// server's own secret, so a database dump alone never holds a usable token. Format: v1.<iv>.<tag>.<ciphertext>, base64url.
const key = (secret: string) => Buffer.from(hkdfSync("sha256", secret, "gatsby", "canvas-token", 32));
const b64 = (b: Buffer) => b.toString("base64url");

export function sealToken(token: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const body = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return ["v1", b64(iv), b64(cipher.getAuthTag()), b64(body)].join(".");
}

export function openToken(sealed: string, secret: string): string {
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !body) throw new Error("bad_seal");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}
