// A write that has not answered in 8 seconds is treated as offline; the request id keeps a late answer harmless.
const LIMIT = 8000;
export const within = <T,>(p: Promise<T>, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), LIMIT))]);
