// What the right-hand Help panel says for each screen: the keys that work there and the one guide that explains it.
// Pure, so a test can hold the guide slugs and titles to the docs. `mod` is the modifier label from useMod.

export type Guide = { slug: string; title: string };

// Most specific first. Titles repeat the docs' own, and help-guides.test.ts fails if they drift.
const GUIDES: [prefix: string, guide: Guide][] = [
  ["/teacher/review", { slug: "hours-and-review", title: "Hours and review" }],
  ["/teacher/students", { slug: "import-students", title: "Import students" }],
  ["/teacher/signups", { slug: "shifts-and-signups", title: "Create shifts and sign-ups" }],
  ["/teacher/calendar", { slug: "shifts-and-signups", title: "Create shifts and sign-ups" }],
  ["/teacher/settings", { slug: "settings", title: "Settings and API keys" }],
];
const TODAY: Guide = { slug: "getting-started", title: "Getting started" };

export const guideFor = (path: string): Guide | undefined => (path === "/teacher" ? TODAY : GUIDES.find(([p]) => path.startsWith(p))?.[1]);

type Keys = [string, string][];

// Review has three views and only the Deck takes the swipe keys; List and Grid stage marks and confirm them together.
export function keysFor(path: string, mod: string, reviewView: string): Keys {
  if (path.startsWith("/teacher/review")) return reviewView === "deck" ? [["D or →", "Present"], ["A or ←", "Absent"], ["W or ↑", "More"], ["Z", "Undo"]] : [[`${mod}Enter`, "Confirm all"]];
  if (path.startsWith("/teacher/signups")) return [["J K", "Move"], ["X", "Select"], ["Space", "Peek"], ["A", "Mark present"], ["N", "Mark absent"]];
  if (path.startsWith("/teacher/students")) return [["J K", "Move"], ["Enter", "Open"], ["/", "Search"]];
  if (path.startsWith("/teacher/calendar")) return [["C", "New shift"], ["Q E", "Step a week"]];
  if (path.startsWith("/teacher/settings")) return [["W S", "Move"], ["Space", "Flip a switch"], ["A D", "Change a number"], ["Q E", "Jump a section"]];
  if (path.startsWith("/teacher/paper")) return [[`${mod}K`, "Search or jump"], ["G then T", "Go to Today"]];
  return [["J K", "Move"], ["Enter", "Open a shift"], ["C", "New shift"]];
}
