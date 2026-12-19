// What the importer's two screens share: the file as read, the rows it becomes and a few small helpers.

import type { Preview } from "./actions";
import { hintFor, type Mapped, type RosterRow } from "./roster-parse";

// fill is the grade given once to every row the file left without one ("" leaves them blank).
export type Sheet = { all: string[][]; head: boolean; map: Mapped[]; source: string; fill: string };
export type Ready = { sheet: Sheet; rows: RosterRow[]; p: Preview | null };

export const bodyOf = (s: Sheet) => (s.head ? s.all.slice(1) : s.all);
export const plural = (n: number, staff?: boolean) => `${n} ${staff ? "staff" : `student${n === 1 ? "" : "s"}`}`;
export const needs = (s: Sheet) => hintFor(s.map, bodyOf(s));
