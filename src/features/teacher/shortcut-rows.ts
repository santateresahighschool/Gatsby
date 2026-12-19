type Section = { title: string; rows: [string, string[]][] };
export type View = "today" | "signups" | "students" | "calendar" | "review-list" | "review-deck" | "review-grid" | "other";

// Which keys the page on screen answers to; Review's three modes each have their own.
export function viewFor(pathname: string, reviewMode: string): View {
  if (pathname === "/teacher") return "today";
  if (pathname.startsWith("/teacher/review")) return `review-${reviewMode === "deck" || reviewMode === "grid" ? reviewMode : "list"}`;
  if (pathname.startsWith("/teacher/signups")) return "signups";
  if (pathname.startsWith("/teacher/calendar")) return "calendar";
  if (pathname === "/teacher/students") return "students";
  return "other";
}

// The sheet lists Anywhere plus only the section the current view answers to; with no view it lists them all.
export const sections = (mod: string, view?: View): Section[] => {
  const all = every(mod);
  if (!view) return all;
  const own = view === "today" ? listPart(all, ["Move", "Open"]) : view === "students" ? listPart(all, ["Move", "Open", "Search"]) : all.find((s) => s.view === view);
  return [all[0], ...(own ? [own] : [])].map(({ title, rows }) => ({ title, rows }));
};
const listPart = (all: (Section & { view?: View })[], keep: string[]) => {
  const l = all.find((s) => s.view === "signups")!;
  return { ...l, rows: l.rows.filter(([label]) => keep.includes(label)) };
};

const every = (mod: string): (Section & { view?: View })[] => [
  {
    title: "Anywhere",
    rows: [
      ["Command menu", [mod.replace("+", ""), "K"]],
      ["New shift", ["C"]],
      ["Go to Today, Review, Signups", ["G", "T / R / S"]],
      ["Go to Calendar, Students, Paper", ["G", "C / U / P"]],
      ["Go to Settings", ["G", ","]],
      ["Hide or show the sidebar", ["["]],
      ["Hide or show the side panel", ["]"]],
      ["Shortcuts", ["?"]],
      ["Back one layer", ["Esc"]],
    ],
  },
  {
    title: "Lists",
    view: "signups",
    rows: [
      ["Move", ["J", "K"]],
      ["Select", ["X"]],
      ["Select a range", ["⇧", "Click"]],
      ["Peek", ["Space"]],
      ["Open", ["Enter"]],
      ["Mark present", ["A"]],
      ["Mark absent", ["N"]],
      ["Assign people to a shift", ["I"]],
      ["Show the check-in word", ["W"]],
      ["In Assign, move and pick", ["W / S", "Space"]],
      ["Search", ["/"]],
    ],
  },
  {
    title: "Calendar",
    view: "calendar",
    rows: [
      ["Last week, next week", ["Q", "E"]],
      ["Last week, next week", ["←", "→"]],
    ],
  },
  {
    title: "Review list",
    view: "review-list",
    rows: [
      ["Move", ["J", "K"]],
      ["Present", ["A"]],
      ["Absent", ["D", "N"]],
      ["Change hours", ["H"]],
      ["Confirm", [mod.replace("+", ""), "↵"]],
    ],
  },
  {
    title: "Review deck",
    view: "review-deck",
    rows: [
      ["Present", ["D", "→"]],
      ["Absent", ["A", "←"]],
      ["Back one card", ["S", "↓"]],
      ["Change hours", ["W", "↑"]],
    ],
  },
  {
    title: "Review grid",
    view: "review-grid",
    rows: [["Confirm", [mod.replace("+", ""), "↵"]]],
  },
];
