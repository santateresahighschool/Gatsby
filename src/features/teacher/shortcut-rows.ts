export const sections = (mod: string): { title: string; rows: [string, string[]][] }[] => [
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
    rows: [
      ["Last week, next week", ["Q", "E"]],
      ["Last week, next week", ["←", "→"]],
    ],
  },
  {
    title: "Review deck",
    rows: [
      ["Present", ["D", "→"]],
      ["Absent", ["A", "←"]],
      ["Undo", ["Z"]],
    ],
  },
];
