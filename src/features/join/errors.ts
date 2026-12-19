// TODO(F3): fold into src/lib/errors.ts when the door core lands. Each line names the problem and the fix.
// Shown on the join form and on /not-on-roster, so it lives once.
export const CLAIMED = "This email is already set up. Go back and sign in the other way: Google or Email me a code.";
const WORDS: Record<string, string> = {
  link_invalid: "This link was replaced. Ask your ASB adviser for the new link or QR code.",
  domain_not_allowed: "That email can't join this school. Use your school email.",
  bad_grade: "Pick your grade, 9 to 12.",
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
