// TODO(F3): move into src/lib/errors.ts when that foundation lands.
// The address the site already gives for questions (privacy and terms).
export const SUPPORT_EMAIL = "hello@antiwhisper.com";

const COPY: Record<string, string> = {
  webmail_domain: "Use your school email to start a school.",
  attest_required: "Tick the box to confirm a teacher or administrator approves.",
  bad_timezone: "Pick a timezone from the list.",
  bad_slug: "Use 2 to 20 letters, numbers or single hyphens, and not a reserved word.",
  slug_taken: "That address is taken. Try another.",
  bad_name: "Enter your school's name, up to 80 letters.",
  too_many_schools: "You have started three schools already. Ask your admin to add you to one.",
  challenge: "Couldn't confirm you're a person. Reload the page and try again.",
  domain_busy: "Ten schools were started from your email domain today. Try again tomorrow.",
  not_signed_in: "Sign in again to start a school.",
  not_an_admin: "Only an admin can change the school. Ask one of your admins.",
};

export const startError = (code: string) => COPY[code] ?? "Couldn't start the school. Try again.";
export const profileError = (code: string) => COPY[code] ?? "Couldn't save the school. Try again.";
