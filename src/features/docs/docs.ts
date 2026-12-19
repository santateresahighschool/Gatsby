import { SETUP } from "./content-setup";
import { RUNNING } from "./content-running";
import type { Doc } from "./types";

// Every page, in sidebar order. Slugs are permanent URLs under /docs (ADR 0066).
export const DOCS: Doc[] = [...SETUP, ...RUNNING];

export const bySlug = (slug: string) => DOCS.find((d) => d.slug === slug);

export const GROUPS = ["Get set up", "Run the program", "For students", "Settings and trust"] as const;

// Sidebar order, which is also the order of the Previous and Next links.
export const ORDERED: Doc[] = GROUPS.flatMap((g) => DOCS.filter((d) => d.group === g));

// The words each page holds, lowercased, for the sidebar search.
export const textOf = (d: Doc) =>
  [d.title, d.description, ...d.sections.flatMap((s) => [s.heading, ...s.body, ...(s.steps ?? [])])].join(" ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").toLowerCase();
