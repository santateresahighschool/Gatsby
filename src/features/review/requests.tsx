"use client";

import { use, useEffect, useState } from "react";
import { Button } from "@/ui/button";
import { write } from "@/lib/write";
import { dayShort, hours, local } from "@/lib/time";
import { useSchoolClock } from "@/lib/school-clock";
import { decideRequest } from "./actions";
import { REASON_MAX, reasonError, type RequestRow } from "./requests-rules";

const field = "h-8 min-w-0 flex-1 rounded-control border border-line bg-bg px-3 text-[13px] outline-none placeholder:text-ink-3 focus:border-accent max-[899px]:h-11 max-[899px]:text-[16px]";
const btn = "h-11 text-[15px] min-[900px]:h-8 min-[900px]:px-3 min-[900px]:text-[13px]";

// Hours a student asked for and shifts they reported as wrong sit above the attendance rows as their own kind. Each decision saves
// on its own: Approve credits the hours, Reject asks for the reason the student reads on their Hours page.
export function Requests({ load, onCount }: { load: Promise<RequestRow[]>; onCount: (n: number) => void }) {
  const all = use(load);
  const { tz } = useSchoolClock();
  const [gone, setGone] = useState<Set<string>>(new Set());
  const rows = all.filter((r) => !gone.has(r.id));
  useEffect(() => onCount(rows.length), [rows.length, onCount]);
  if (!rows.length) return null;

  const decide = (r: RequestRow, approve: boolean, note?: string) =>
    void write({
      label: approve ? `Approved ${hours(r.hours)}h for ${r.who}` : `Rejected ${r.who}'s request`,
      key: `request:${r.id}`,
      fail: `Could not decide ${r.who}'s request`,
      apply: () => setGone((g) => new Set(g).add(r.id)),
      revert: () => setGone((g) => new Set([...g].filter((x) => x !== r.id))),
      commit: () => decideRequest(r.id, approve, note),
    });

  return (
    <section aria-label="Hour requests" className="shrink-0 border-b border-line px-5 pb-2 min-[900px]:px-4">
      <h2 className="pt-3 text-[13px] font-medium text-ink-3 min-[900px]:text-[12px]">Hour requests {rows.length}</h2>
      <ul className="max-h-[40vh] overflow-y-auto">
        {rows.map((r) => (
          <Row key={r.id} r={r} date={dayShort(local(r.at, tz).date)} decide={decide} />
        ))}
      </ul>
    </section>
  );
}

function Row({ r, date, decide }: { r: RequestRow; date: string; decide: (r: RequestRow, approve: boolean, note?: string) => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const bad = reasonError(note);
  return (
    <li className="flex flex-col gap-2 border-b border-line py-3 last:border-b-0 min-[900px]:flex-row min-[900px]:items-center min-[900px]:gap-4">
      <div className="min-w-0 flex-1 text-[15px] text-ink-3 min-[900px]:text-[13px]">
        <p className="flex items-center gap-2">
          <span className="truncate text-[16px] font-medium text-ink min-[900px]:text-[13px]">{r.who}</span>
          <span className="shrink-0 rounded-full bg-panel px-2 py-0.5 text-[12px] text-ink-2">{r.kind === "wrong" ? "This is wrong" : "Asked for hours"}</span>
        </p>
        <p className="truncate">
          {r.what}
          {r.kind === "asked" && `, ${date}`}
        </p>
      </div>
      <span className="num shrink-0 text-[15px] text-ink-2 min-[900px]:text-[13px]">{hours(r.hours)} hours</span>
      {rejecting ? (
        <form
          className="flex items-center gap-2 min-[900px]:w-[22rem]"
          onSubmit={(e) => {
            e.preventDefault();
            if (!bad) decide(r, false, note.trim());
          }}
        >
          <input
            autoFocus
            value={note}
            maxLength={REASON_MAX}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setRejecting(false))}
            placeholder="Reason the student sees"
            aria-label={`Reason for rejecting ${r.who}`}
            className={field}
          />
          <Button type="submit" variant="primary" disabled={!!bad} className={btn}>
            Reject
          </Button>
          <Button type="button" variant="quiet" onClick={() => setRejecting(false)} className={btn}>
            Cancel
          </Button>
        </form>
      ) : (
        <div className="flex items-center gap-2">
          <Button variant="ink" onClick={() => decide(r, true)} aria-label={`Approve ${r.who}`} className={btn + " flex-1 min-[900px]:flex-none"}>
            Approve
          </Button>
          <Button variant="quiet" onClick={() => setRejecting(true)} aria-label={`Reject ${r.who}`} className={btn + " flex-1 bg-panel text-ink min-[900px]:flex-none"}>
            Reject
          </Button>
        </div>
      )}
    </li>
  );
}
