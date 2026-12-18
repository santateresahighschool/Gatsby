// Copy for every named SQL code (ADR 0033): each line names the problem and the fix, so the person is never left guessing.
export const ERRORS: Record<string, string> = {
  not_allowed: "You can't file purchase requests. Ask an admin for money access.",
  bad_title: "Give the request a title of 1 to 120 characters.",
  bad_amount: "Enter an amount above $0 and up to $1,000,000.",
  bad_account: "Name the account, up to 60 characters.",
  purchase_not_found: "That request is gone. Refresh the list.",
  not_an_admin: "Only admins can decide a request. Ask an admin.",
  reason_required: "Add a reason before denying.",
  already_decided: "Someone already decided this request. Refresh to see how.",
  not_reopenable: "This request can't go back to waiting.",
};

// The copy for a code, or the caller's fallback when the code is unknown.
export const words = (code: string | undefined, fallback: string): string => (code && ERRORS[code]) || fallback;
