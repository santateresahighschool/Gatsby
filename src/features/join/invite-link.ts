// The token inside whatever a person pasted: a full link, a scanned text, or a copied line that contains /join/<token>.
export function inviteToken(pasted: string): string | null {
  return /\/join\/([A-Za-z0-9_-]{4,200})/.exec(String(pasted ?? ""))?.[1] ?? null;
}

// The sentence that travels with a join link, so a pasted link in a class chat says what it is.
export function inviteMessage(school: string, kind: "student" | "staff" = "student"): string {
  const name = school.trim();
  if (kind === "staff") return name ? `Join ${name} staff on Gatsby.` : "Join our staff on Gatsby.";
  return name ? `Join ${name} ASB on Gatsby to sign up for shifts.` : "Join our ASB on Gatsby to sign up for shifts.";
}

// The label of the Share with students step: it counts arrivals once anyone is in, and stays plain before that.
export function shareLabel(joined: number, roster: number): string {
  if (joined < 1) return "Share with students";
  return `Share with students, ${joined} of ${Math.max(joined, roster)} joined`;
}
