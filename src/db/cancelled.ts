// A cancel inside the last day before the shift starts leaves the teacher short-handed; the roster flags it Late.
export const LATE_CANCEL_MS = 24 * 60 * 60 * 1000;

export function isLateCancel(cancelledAt: string, startsAt: string): boolean {
  return new Date(startsAt).getTime() - new Date(cancelledAt).getTime() <= LATE_CANCEL_MS;
}
