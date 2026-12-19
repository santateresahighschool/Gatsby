// Pure rules for the Paper In camera, kept out of the client component so the node tests can reach them.

export const INSTANT_MS = 400; // a refusal faster than a person can click means the browser blocked it without asking

// True when asking again cannot work, so Approve camera should open the upload picker instead.
export function refusedOutright(elapsedMs: number, permission: PermissionState | undefined): boolean {
  return elapsedMs < INSTANT_MS || permission === "denied";
}

export const DESKTOP_QUERY = "(min-width: 900px) and (pointer: fine)";

// A laptop has no back camera to point at a sheet, so it leads with Upload and keeps the webcam one click away.
export function leadsWithUpload(wide: boolean, finePointer: boolean): boolean {
  return wide && finePointer;
}
