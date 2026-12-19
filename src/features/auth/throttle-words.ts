const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

// What a throttled code request says: the time it lifts when the server gave one.
export function throttledWords(retryAt?: string): string {
  const at = retryAt ? new Date(retryAt) : null;
  return at && !Number.isNaN(at.getTime()) ? `Too many codes. Try again at ${clock.format(at)}.` : "Too many codes. Try again later.";
}
