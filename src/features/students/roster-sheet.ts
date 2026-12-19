// What the importer's two screens share: the file as read, the rows it becomes and a few small helpers.

import type { Preview } from "./actions";
import type { Mapped, RosterRow } from "./roster-parse";

// fill is the grade given once to every row the file left without one ("" leaves them blank).
export type Sheet = { all: string[][]; head: boolean; map: Mapped[]; source: string; fill: string };
export type Ready = { sheet: Sheet; rows: RosterRow[]; p: Preview | null };

export const bodyOf = (s: Sheet) => (s.head ? s.all.slice(1) : s.all);
export const plural = (n: number, staff?: boolean) => `${n} ${staff ? "staff" : `student${n === 1 ? "" : "s"}`}`;
export const needs = (m: Mapped[]) => (!m.includes("email") ? "Pick the email column." : !(m.includes("name") || m.includes("first") || m.includes("last")) ? "Pick the name column." : null);
