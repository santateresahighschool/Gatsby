const MAX_CENTS = 100_000_000; // $1,000,000, the same ceiling the table enforces

// "12.50" or "$1,200" to cents, or null for anything the request RPC would refuse: empty, zero, negative, more than two decimals, over $1,000,000.
export function parseDollars(text: string): number | null {
  const m = /^\$?(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim().replace(/,/g, ""));
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

export const formatDollars = (cents: number): string =>
  "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
