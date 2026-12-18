// TODO(F3): fold into src/lib/errors.ts when the door core lands. Each line names the problem and the fix.
const WORDS: Record<string, string> = {
  link_invalid: "This link no longer works. Ask an admin for a new one.",
  domain_not_allowed: "That email can't join this school. Sign in with your school email.",
  bad_grade: "Pick your grade, 9 to 12.",
  account_disabled: "This account has been turned off. Ask an admin.",
  email_already_claimed: "That email is already linked to another sign-in. Ask an admin.",
  not_signed_in: "Sign in to join.",
  not_a_teacher: "Only admins can do this.",
  not_pending: "Someone already answered this one.",
  person_not_found: "That person is gone. Refresh the list.",
  not_requeueable: "That person can't go back to the queue.",
  bad_kind: "That link doesn't exist.",
};
export const words = (code: string) => WORDS[code] ?? "Something went wrong. Try again.";
