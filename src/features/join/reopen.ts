// A member who opens the join link again has nothing left to confirm, so they go straight to their home page.
// Null means stay: not a member yet, or signed in without a roster row to send home.
export function reopenPath<P>(member: boolean, person: P | null, home: (p: P) => string): string | null {
  return member && person ? home(person) : null;
}
