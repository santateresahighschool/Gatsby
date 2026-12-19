// The ?open=<shiftId> a reminder or shared link carries. It only has to work once, so the address drops it as soon as
// the sheet shows something else, which keeps a reload or the back button from reopening a sheet the student closed.
export function withoutOpen(href: string, openId: string | null): string | null {
  const u = new URL(href, "https://x.invalid");
  const asked = u.searchParams.get("open");
  if (asked === null || asked === openId) return null;
  u.searchParams.delete("open");
  return u.pathname + u.search + u.hash;
}

// A link names a shift that the upcoming list no longer has: cancelled, started or never there.
export const isGone = (open: string | undefined, ids: string[]) => !!open && !ids.includes(open);
