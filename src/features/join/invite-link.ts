// The token inside whatever a person pasted: a full link, a scanned text, or a copied line that contains /join/<token>.
export function inviteToken(pasted: string): string | null {
  return /\/join\/([A-Za-z0-9_-]{4,200})/.exec(String(pasted ?? ""))?.[1] ?? null;
}
