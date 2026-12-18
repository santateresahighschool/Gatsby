# 0029 Open Door: a failed Google sign-in lands on the email-code step

Status: accepted, 2026-12-18. Refines 0022 and 0027.

## Decision

When Google refuses a sign-in, the person lands on the email step of the sign-in page instead of `/not-on-roster?why=error`. A Workspace for Education admin blocking third-party apps for under-18 accounts (`admin_policy_enforced`, or `access_denied` whose description names an admin, policy or organization) shows one line saying Google blocked it for their school account; any other failure shows that Google didn't sign them in; a cancel returns to the page quietly. The email field is prefilled when Google gave us the address (from the ID token on the on-page button) and focused, so the code is one tap away. The classification lives in `src/features/auth/google-error.ts` and is used by the redirect callback, the ID-token action and the button.

Google's on-page button has no cancel or error callback, so a popup that closes without a credential (a cancel, or Google's own "Access blocked" page) is noticed as window focus returning with no credential within 1.5 seconds, and shows the same failure line.

Roster outcomes (pending, disabled, already claimed) still go to `/not-on-roster`, since the email code would end in the same place.

## Why

Josh's rule is that Gatsby never contacts district IT, so there is no allowlist request, `/it` page or Marketplace listing. If the district's policy blocks Google for students, the email code is the door that cannot be locked, and the first day of the pilot cannot hinge on a policy setting we will never ask about.
