// A shift only turns into a row on Hours once it has finished: while it is on, there is nothing to credit or report yet.
// Pure so the test runner loads it without the app's path aliases.
export const isOver = (endsAt: string | null, now: number) => endsAt !== null && new Date(endsAt).getTime() <= now;
