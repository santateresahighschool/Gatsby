// The console's route tree. Roots are the sections; a child names its parent so "up" always has somewhere to go.
// Other areas append their routes here (most specific first), e.g. /teacher/shifts/[id] or the kiosk picker.
export type Route = { id: string; label: string; path: string; parent?: string; match: (path: string, q: URLSearchParams) => boolean };

const root = (id: string, label: string, path: string): Route => ({
  id,
  label,
  path,
  match: (p) => (path === "/teacher" ? p === path : p === path || p.startsWith(path + "/")),
});

export const ROUTES: Route[] = [
  { id: "roster-import", label: "Import", path: "/teacher/students/import", parent: "students", match: (p) => p === "/teacher/students/import" },
  { id: "student", label: "Student", path: "/teacher/students/[id]", parent: "students", match: (p) => /^\/teacher\/students\/[^/]+$/.test(p) },
  { id: "shift-signups", label: "Shift", path: "/teacher/signups?shift=", parent: "signups", match: (p, q) => p === "/teacher/signups" && !!q.get("shift") },
  root("today", "Today", "/teacher"),
  root("calendar", "Calendar", "/teacher/calendar"),
  root("signups", "Signups", "/teacher/signups"),
  root("review", "Review", "/teacher/review"),
  root("students", "Students", "/teacher/students"),
  root("paper", "Paper", "/teacher/paper"),
  root("settings", "Settings", "/teacher/settings"),
];

const byId = new Map(ROUTES.map((r) => [r.id, r]));

export function routeOf(url: string): Route | undefined {
  const u = new URL(url, "http://x");
  return ROUTES.find((r) => r.match(u.pathname, u.searchParams));
}

export function parentOf(url: string): Route | undefined {
  const p = routeOf(url)?.parent;
  return p ? byId.get(p) : undefined;
}

// In-app history, newest last. Only decides whether "back" may use the browser's history; the browser still does the going.
export type NavEvent = { kind: "push" | "replace" | "pop"; url: string };
export const CAP = 50;

const pathOf = (url: string) => url.split("?")[0];

export function step(stack: string[], e: NavEvent): string[] {
  const top = stack[stack.length - 1];
  if (top === e.url) return stack;
  if (!top) return [e.url];
  if (e.kind === "pop") {
    const i = stack.lastIndexOf(e.url, stack.length - 2);
    return i >= 0 ? stack.slice(0, i + 1) : [...stack, e.url].slice(-CAP);
  }
  // A query-only change on the same page is a filter (useQueryState replaces), so it never adds a back step.
  if (e.kind === "replace" || pathOf(top) === pathOf(e.url)) return [...stack.slice(0, -1), e.url];
  if (stack[stack.length - 2] === e.url) return stack.slice(0, -1);
  return [...stack, e.url].slice(-CAP);
}

// Where "back" goes: the previous in-app entry when there is one, otherwise up to the parent section's last place or its root.
export function backTarget(stack: string[], url: string): { history: boolean; url: string; label: string } | null {
  const prev = stack.length >= 2 && stack[stack.length - 1] === url ? stack[stack.length - 2] : undefined;
  if (prev) return { history: true, url: prev, label: routeOf(prev)?.label ?? "Back" };
  const parent = parentOf(url);
  if (!parent) return null;
  const last = [...stack].reverse().find((s) => routeOf(s)?.id === parent.id);
  return { history: false, url: last ?? parent.path, label: parent.label };
}
