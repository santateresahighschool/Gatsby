// TODO(F3): fold into src/lib/errors.ts when the door core lands. Each line names the problem and the fix.
// Shown on the join form and on /not-on-roster, so it lives once.
export const CLAIMED = "This email is already set up. Go back and sign in the other way: Google or Email me a code.";
const WORDS: Record<string, string> = {
  link_invalid: "This link doesn't work. It may be old or cut off. Ask your adviser to send it again.",
  domain_not_allowed: "That email can't join this school. Use your school email.",
  bad_grade: "Pick your grade, 9 to 12.",
  grade_not_offered: "Pick a grade your school offers.",
  bad_period: "That period isn't right. Pick 1 to 7 or skip it.",
  bad_name: "Add your first and last name.",
  account_disabled: "This account has been turned off. Ask your ASB adviser.",
  email_already_claimed: CLAIMED,
  not_signed_in: "Sign in to join.",
  not_a_teacher: "Only admins can do this.",
  not_pending: "Someone already answered this one.",
  person_not_found: "That person is gone. Refresh the list.",
  not_requeueable: "That person can't go back to the queue.",
  bad_kind: "That link doesn't exist.",
};
export const words = (code: string) => WORDS[code] ?? "Something went wrong. Try again.";

// A call that never reached the server (wifi dropped, tunnel, slow network) keeps the form and says what to tap.
export const failedCall = (online: boolean, again: string) => (online ? `That didn't go through. Tap ${again} again.` : `No connection. Check your wifi, then tap ${again} again.`);

// What the join form says under the button. A wrong address on a staff link is not a wrong school email, so it gets its own fix.
export function joinRefusal(code: string, error: string, o: { kind: "student" | "staff"; email: string; school: string }): string {
  if (code !== "domain_not_allowed") return error;
  return o.kind === "staff" ? `${o.email} isn't a staff address. Students: ask your adviser for the student link.` : `${o.email} can't join ${o.school}. Use your school email.`;
}

// join_link_info raises link_invalid for a token that is not live. Any other error is the server having a bad moment, which must not read as a dead link.
export const isDeadLink = (error: unknown) => (error as { message?: string } | null)?.message?.includes("link_invalid") === true;
