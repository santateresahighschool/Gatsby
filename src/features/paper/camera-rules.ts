// Pure rules for the Paper In camera, kept out of the client component so the node tests can reach them.

export const INSTANT_MS = 400; // a refusal faster than a person can click means the browser blocked it without asking

// True when asking again cannot work, so Approve camera should open the upload picker instead.
export function refusedOutright(elapsedMs: number, permission: PermissionState | undefined): boolean {
  return elapsedMs < INSTANT_MS || permission === "denied";
}
