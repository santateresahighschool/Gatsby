"use client";

// The one preview screen of the importer (ADR 0067, 0075): columns, the missing-grade question once, then what will land.

import { Button } from "@/ui/button";
import { Switch } from "@/ui/switch";
import { RosterMapper } from "./roster-mapper";
import type { Mapped } from "./roster-parse";
import { bodyOf, needs, plural, type Ready, type Sheet } from "./roster-sheet";

const WORD: Record<string, string> = { name: "no name", email: "bad email", grade: "bad grade", duplicate: "repeated" };
const select = "h-8 rounded-control border border-line bg-bg px-2 text-[13px] text-ink outline-none focus:border-accent max-[899px]:h-11 max-[899px]:text-[16px]";

export function RosterReview({ r, staff, onSheet, onImport, onClear }: { r: Ready; staff: boolean; onSheet: (s: Sheet) => void; onImport: () => void; onClear: () => void }) {
  const { sheet, rows, p } = r;
  const pick = (col: number, f: Mapped) => onSheet({ ...sheet, map: sheet.map.map((x, c) => (c === col ? f : x === f && f !== null ? null : x)) });
  const flip = (head: boolean) => onSheet({ ...sheet, head, map: sheet.map });
  const hint = needs(sheet);
  // Where the addresses came from, when the column's own heading does not say email (a shifted file, or a pick by hand).
  const at = sheet.map.indexOf("email");
  const from = sheet.head && at >= 0 && sheet.all[0][at] && !/mail/i.test(sheet.all[0][at]) ? `Email taken from column ${at + 1}, headed "${sheet.all[0][at]}".` : null;
  // No name column: the names are made from the addresses, so say so once, with one real example.
  const made = !hint && sheet.map.length > 0 && !sheet.map.some((f) => f === "name" || f === "first" || f === "last") ? rows.find((x) => x.name && x.email) : undefined;
  const skipped = p ? p.rejected.reduce<Record<string, number>>((n, x) => ({ ...n, [x.reason]: (n[x.reason] ?? 0) + 1 }), {}) : {};
  const hours = rows.filter((x) => Number(x.hours) > 0);
  const total = Math.round(hours.reduce((n, x) => n + Number(x.hours), 0) * 100) / 100;
  // The file's own grades first; only what it left blank is asked about, and once.
  const blank = staff ? 0 : rows.filter((x) => !x.grade).length;
  const stat = (n: number, label: string, note?: string) => (
    <div className="flex flex-col gap-0.5">
      <span className="num text-[28px] font-semibold leading-none text-ink">{n}</span>
      <span className="text-[13px] text-ink-3">{label}</span>
      {note && <span className="text-[12px] text-ink-3">{note}</span>}
    </div>
  );
  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex flex-col gap-3">
        <RosterMapper head={sheet.head ? sheet.all[0] : null} body={bodyOf(sheet)} map={sheet.map} staff={staff} onPick={pick} />
        <label className="flex items-center gap-2 text-[13px] text-ink-2 max-[899px]:text-[15px]">
          <Switch checked={sheet.head} onChange={flip} label="First row is headings" />
          First row is headings
        </label>
      </div>
      {hint && <p role="status" className="text-[13px] text-warn max-[899px]:text-[15px]">{hint}</p>}
      {!hint && from && <p role="status" className="text-[13px] text-ink-3 max-[899px]:text-[15px]">{from}</p>}
      {made && <p role="status" className="text-[13px] text-ink-3 max-[899px]:text-[15px]">No name column, so names come from the addresses: {made.email.split("@")[0]}@ becomes {made.name}.</p>}
      {(blank > 0 || sheet.fill) && (
        <label className="flex flex-wrap items-center gap-2 text-[13px] text-ink-2 max-[899px]:text-[15px]">
          {blank > 0 ? `${blank} ${blank === 1 ? "has" : "have"} no grade. Put them in` : "Those without a grade are in"}
          <select value={sheet.fill} onChange={(e) => onSheet({ ...sheet, fill: e.target.value })} aria-label="Grade for rows without one" className={select}>
            <option value="">Leave blank</option>
            {[9, 10, 11, 12].map((g) => (
              <option key={g} value={g}>
                Grade {g}
              </option>
            ))}
          </select>
        </label>
      )}
      {p && (
        <>
          <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
            {stat(p.new, "new", !staff && rows.some((x) => !x.grade) ? "some without a grade" : undefined)}
            {stat(p.exists, "already there")}
            {hours.length > 0 && stat(hours.length, `${hours.length === 1 ? "gets" : "get"} hours`, `${total} in all`)}
            {stat(p.rejected.length, "skipped", Object.entries(skipped).map(([k, n]) => `${n} ${WORD[k] ?? k}`).join(", "))}
            {!staff && p.offDomain > 0 && stat(p.offDomain, "other domain", "not school addresses")}
          </div>
          {p.rejected.length > 0 && (
            <div role="table" aria-label="Skipped rows" className="flex flex-col">
              {p.rejected.slice(0, 12).map((x) => (
                <div role="row" key={x.row} className="grid grid-cols-[48px_minmax(0,1fr)_72px] items-center gap-3 border-t border-line/60 py-1.5 text-[13px]">
                  <span className="num text-ink-3">{x.row}</span>
                  <span className="truncate text-ink-2">{rows[x.row - 1]?.email || rows[x.row - 1]?.name || "—"}</span>
                  <span className="text-warn">{WORD[x.reason] ?? x.reason}</span>
                </div>
              ))}
              {p.rejected.length > 12 && <span className="border-t border-line/60 pt-1.5 text-[13px] text-ink-3">and {p.rejected.length - 12} more</span>}
            </div>
          )}
        </>
      )}
      <div className="flex items-center gap-2 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
        <Button variant="quiet" size="md" onClick={onClear} className="max-[899px]:h-11">
          Clear
        </Button>
        <Button variant="primary" size="md" onClick={onImport} disabled={!p || (p.new === 0 && hours.length === 0)} className="max-[899px]:h-11 max-[899px]:text-[16px]">
          {p?.new ? `Import ${plural(p.new, staff)}${hours.length ? " and hours" : ""}` : hours.length ? "Import hours" : `Import ${plural(0, staff)}`}
        </Button>
      </div>
    </div>
  );
}
