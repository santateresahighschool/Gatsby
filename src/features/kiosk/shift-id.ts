// A shift id is a uuid; anything else (a mistyped or truncated URL) can never name a shift, so the page answers without a query.
export const isShiftId = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
