// TODO(F3): move into src/lib/errors.ts when that foundation lands.
const COPY: Record<string, string> = {
  webmail_domain: "Use your school email to start a school.",
  attest_required: "Tick the box to confirm a teacher or administrator approves.",
  bad_timezone: "Pick a timezone from the list.",
  bad_name: "Enter your school's name, up to 80 letters.",
  too_many_schools: "You have started three schools already. Ask your admin to add you to one.",
  not_signed_in: "Sign in again to start a school.",
  not_an_admin: "Only an admin can change the school. Ask one of your admins.",
};

export const startError = (code: string) => COPY[code] ?? "Couldn't start the school. Try again.";
export const profileError = (code: string) => COPY[code] ?? "Couldn't save the school. Try again.";
