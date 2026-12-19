// A shift turns into a row on Hours once it has finished, or while the student is checked in to it: until it ends there is nothing to credit or report.
// Pure so the test runner loads it without the app's path aliases.
// Checked in and not yet over: it shows as a counting row, with nothing to credit or report until it ends.
export const inProgress = (checkedInAt: string | null, endsAt: string | null, now: number) => checkedInAt !== null && !isOver(endsAt, now);
export const isOver = (endsAt: string | null, now: number) => endsAt !== null && new Date(endsAt).getTime() <= now;
