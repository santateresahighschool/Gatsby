"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Assignable, Assigned, ShiftWithCounts } from "@/db/types";
import { touchFirst } from "@/lib/keyboard-inset";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { dayShort, range } from "@/lib/time";
import { write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { GradeChip } from "@/ui/grade-chip";
import { useTeacher } from "@/features/teacher/store";
import { assign, loadRoster, unassign } from "./actions";
import { AnswerChip } from "./answer-chip";
import { seats } from "@/features/signups/capacity";
import { tally } from "./tally";

const field = "h-9 max-[899px]:h-11 max-[899px]:text-[16px] w-full rounded-control border border-line bg-bg px-3 text-[13px] outline-none placeholder:text-ink-3 focus:border-accent";
const GRADES = [9, 10, 11, 12];

// Ask people to take a shift. With no shift given it first asks which one; then it lists who can be asked, with what each already said.
export function AssignDialog({ open, shiftId, onPick, onClose }: { open: boolean; shiftId: string; onPick: (id: string) => void; onClose: () => void }) {
  const t = useTeacher();
  const sc = useSchoolClock();
  const shift = t.shifts.find((s) => s.id === shiftId);
  const upcoming = useMemo(() => t.shifts.filter((s) => !sc.isPast(s.date, s.end)), [t.shifts, sc]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Assign people" sheet top="10vh" className="w-[460px]">
      {shift ? <Roster key={shift.id} shift={shift} onClose={onClose} /> : <ShiftList shifts={upcoming} onPick={onPick} onNew={() => (onClose(), t.openCreate())} />}
    </Dialog>
  );
}

function ShiftList({ shifts, onPick, onNew }: { shifts: ShiftWithCounts[]; onPick: (id: string) => void; onNew: () => void }) {
  return (
    <div className="scroll-y flex max-h-80 flex-col p-1.5">
      <p className="px-2 pt-2 pb-1.5 text-[13px] font-medium text-ink-2 max-[899px]:text-[15px]">Which shift?</p>
      {shifts.length === 0 && (
        <div className="flex flex-col items-start gap-3 px-2 py-6 text-ink-3">
          <p>No upcoming shifts.</p>
          <Button variant="outline" onClick={onNew} className="max-[899px]:h-11 max-[899px]:px-4">
            New shift
            <Kbd className="max-[899px]:hidden">C</Kbd>
          </Button>
        </div>
      )}
      {shifts.map((s) => (
        <button key={s.id} onClick={() => onPick(s.id)} className="flex h-8 items-center justify-between gap-4 rounded-control px-2 text-left text-[13px] hover:bg-panel max-[899px]:h-11 max-[899px]:text-[16px]">
          <span className="truncate">{s.title}</span>
          <span className="num shrink-0 text-ink-3">
            {dayShort(s.date)} {range(s.start, s.end)} · <span className={s.capacity > 0 && s.filled >= s.capacity ? "text-bad" : ""}>{seats(s)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Roster({ shift, onClose }: { shift: ShiftWithCounts; onClose: () => void }) {
  const [assigned, setAssigned] = useState<Assigned[] | null>(null);
  const [people, setPeople] = useState<Assignable[]>([]);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState<number | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sure, setSure] = useState(false);
  const [previous, setPrevious] = useState<{ date: string; ids: string[] } | null>(null);
  const [cur, setCur] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);
  const { signups, addToShift } = useTeacher();
  // People already signed up (a seat or the waitlist) are on the shift: asking them again would only text someone who said yes.
  const onShift = useMemo(() => new Set(signups.filter((r) => r.shiftId === shift.id).map((r) => r.studentId)), [signups, shift.id]);

  const refresh = useCallback(async () => {
    const r = await loadRoster(shift.id);
    if (!r.ok) return setError(r.error);
    setError("");
    setAssigned(r.assigned);
    setPeople(r.people);
    setPrevious(r.previous);
  }, [shift.id]);
  useEffect(() => {
    // Fetch once per shift; the roster is the server's answer, never a cache of it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const asked = useMemo(() => new Map((assigned ?? []).map((a) => [a.personId, a])), [assigned]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    const list = people.filter((p) => (!n || p.name.toLowerCase().includes(n)) && (!grade || p.grade === grade));
    const open = (p: Assignable) => !asked.has(p.personId) && !onShift.has(p.personId);
    return [...list.filter((p) => asked.has(p.personId)), ...list.filter(open), ...list.filter((p) => !asked.has(p.personId) && onShift.has(p.personId))];
  }, [people, q, grade, asked, onShift]);
  const free = rows.filter((p) => !asked.has(p.personId) && !onShift.has(p.personId));
  const allPicked = free.length > 0 && free.every((p) => picked.has(p.personId));

  // "Same as last time": the people from the last shift of this event who can still be asked here.
  const again = useMemo(() => (previous ? people.filter((p) => previous.ids.includes(p.personId) && !asked.has(p.personId) && !onShift.has(p.personId)) : []), [previous, people, asked, onShift]);
  const againAll = again.length > 0 && again.every((p) => picked.has(p.personId));

  // W and S (or J and K, or the arrows) walk the list, Space picks: the whole roster without the mouse.
  const move = (d: number) => {
    const n = rows.length;
    if (!n) return;
    const next = Math.min(n - 1, Math.max(0, cur + d));
    setCur(next);
    listRef.current?.querySelector(`[data-row="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };
  const choose = (next: Set<string>) => {
    setPicked(next);
    setSure(false);
  };
  const toggle = (id: string) => choose(picked.has(id) ? new Set([...picked].filter((x) => x !== id)) : new Set([...picked, id]));

  function send() {
    const who = people.filter((p) => picked.has(p.personId));
    if (!who.length) return;
    // Texting more than 20 people asks once, inline (DESIGN.md sensibility checks).
    if (who.length > 20 && !sure) return setSure(true);
    const ids = who.map((p) => p.personId);
    let made: string[] = [];
    choose(new Set());
    void write({
      label: `Asked ${who.length === 1 ? who[0].name : `${who.length} people`} to take ${shift.title}`,
      key: `assign:${shift.id}`,
      fail: "Could not assign",
      apply: () => setAssigned((cur) => [...(cur ?? []), ...who.map((p): Assigned => ({ id: `new-${p.personId}`, personId: p.personId, name: p.name, role: p.role, grade: p.grade, answer: "pending", answeredAt: null, via: null }))]),
      revert: () => setAssigned((cur) => (cur ?? []).filter((a) => !ids.includes(a.personId))),
      commit: async () => {
        const r = await assign(shift.id, ids);
        if (!r.ok) return r;
        made = r.added;
        void refresh();
        return { ok: true };
      },
      undoCommit: async () => (made.length ? unassign(made) : { ok: true }),
    });
  }

  // "Add to shift" puts the picked people on it now (no text, no answer to wait for); the board's own write does the seats, the waitlist and the Undo toast.
  function addNow() {
    const ids = [...picked];
    if (!ids.length) return;
    choose(new Set());
    addToShift(ids, shift.id);
  }
  const left = Math.max(0, shift.capacity - shift.filled);
  const overflow = Math.max(0, picked.size - left);

  function withdraw(a: Assigned) {
    let id = a.id;
    void write({
      label: `Took ${a.name} off ${shift.title}`,
      key: `assign:${shift.id}`,
      fail: `Could not remove ${a.name}`,
      apply: () => setAssigned((cur) => (cur ?? []).filter((x) => x.personId !== a.personId)),
      revert: () => setAssigned((cur) => [...(cur ?? []), a]),
      commit: async () => unassign([id]),
      undoCommit: async () => {
        const r = await assign(shift.id, [a.personId]);
        if (r.ok && r.added[0]) id = r.added[0];
        void refresh();
        return r.ok ? { ok: true } : r;
      },
    });
  }

  return (
    <div
      className="flex flex-col"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          send();
          return;
        }
        if (e.altKey || e.metaKey || e.ctrlKey) return;
        const typing = (e.target as HTMLElement).tagName === "INPUT" && (e.target as HTMLInputElement).type === "text";
        const k = e.key;
        // In the search box only the arrows move, since W and S are letters there.
        if (k === "ArrowDown" || (!typing && (k.toLowerCase() === "s" || k.toLowerCase() === "j"))) {
          e.preventDefault();
          if (typing) listRef.current?.focus();
          move(1);
        } else if (k === "ArrowUp" || (!typing && (k.toLowerCase() === "w" || k.toLowerCase() === "k"))) {
          e.preventDefault();
          if (typing) listRef.current?.focus();
          move(-1);
        } else if (!typing && (k === " " || k.toLowerCase() === "x") && cur >= 0 && rows[cur] && !asked.has(rows[cur].personId) && !onShift.has(rows[cur].personId)) {
          e.preventDefault();
          toggle(rows[cur].personId);
        }
      }}
    >
      <div className="px-4 pt-4 max-[899px]:px-5 max-[899px]:pt-5">
        <h2 className="display truncate text-[17px] leading-6">{shift.title}</h2>
        <p className="num text-ink-3 max-[899px]:text-[15px]">
          {dayShort(shift.date)} {range(shift.start, shift.end)} · {seats(shift)}
          {assigned && assigned.length > 0 && <> · {tally(assigned)}</>}
        </p>
      </div>
      <div className="flex flex-col gap-2 p-4 pb-2 max-[899px]:px-5">
        <input autoFocus={!touchFirst()} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names" aria-label="Search names" className={field} />
        <div className="flex items-center gap-1 overflow-x-auto" role="group" aria-label="Grade">
          {[null, ...GRADES].map((g) => (
            <button
              key={g ?? "all"}
              onClick={() => setGrade(g)}
              aria-pressed={grade === g}
              className={cn("num h-7 shrink-0 rounded-control px-3 text-[13px] text-ink-2 hover:bg-panel max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px]", grade === g && "bg-panel font-medium text-ink")}
            >
              {g ?? "All"}
            </button>
          ))}
          <button disabled={!free.length} onClick={() => choose(allPicked ? new Set() : new Set(free.map((p) => p.personId)))} className="num ml-auto h-7 shrink-0 rounded-control px-3 text-[13px] text-accent hover:bg-panel disabled:opacity-40 max-[899px]:h-11 max-[899px]:text-[15px]">
            {allPicked ? "Clear" : `Pick all ${free.length}`}
          </button>
        </div>
      </div>
      {again.length > 0 && previous && (
        <div className="px-4 pb-1 max-[899px]:px-5">
          <button
            onClick={() => choose(againAll ? new Set([...picked].filter((id) => !again.some((p) => p.personId === id))) : new Set([...picked, ...again.map((p) => p.personId)]))}
            aria-pressed={againAll}
            className={cn("num h-7 rounded-control border border-line px-3 text-[13px] text-ink-2 hover:bg-panel max-[899px]:h-11 max-[899px]:text-[15px]", againAll && "bg-panel font-medium text-ink")}
          >
            Same as {dayShort(previous.date)} ({again.length})
          </button>
        </div>
      )}
      <div ref={listRef} tabIndex={-1} onFocus={(e) => e.target === e.currentTarget && cur < 0 && setCur(0)} className="scroll-y flex max-h-[min(320px,45dvh)] min-h-24 flex-col px-2 pb-1 outline-none">
        {error && <p role="alert" className="px-2 py-4 text-bad">{error}</p>}
        {!error && assigned === null && <p className="px-2 py-6 text-ink-3">Loading</p>}
        {!error && assigned !== null && rows.length === 0 && <p className="px-2 py-6 text-ink-3">Nobody matches.</p>}
        {rows.map((p, i) => {
          const a = asked.get(p.personId);
          const here = i === cur ? "bg-panel" : "";
          const on = !a && onShift.has(p.personId);
          const firstOn = on && !(i > 0 && !asked.has(rows[i - 1].personId) && onShift.has(rows[i - 1].personId));
          return on ? (
            <Fragment key={p.personId}>
              {firstOn && <p className="px-2 pt-2 pb-1 text-[13px] text-ink-3 max-[899px]:text-[15px]">On this shift</p>}
              <div data-row={i} className={cn("flex min-h-8 items-center gap-3 rounded-control px-2 text-[13px] text-ink-3 max-[899px]:min-h-11 max-[899px]:text-[16px]", here)}>
                <span className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  {p.name} <GradeChip grade={p.grade} />
                </span>
                <span>Signed up</span>
              </div>
            </Fragment>
          ) : a ? (
            <div key={p.personId} data-row={i} className={cn("flex min-h-8 items-center gap-2 rounded-control px-2 text-[13px] max-[899px]:min-h-11 max-[899px]:text-[16px]", here)}>
              <span className="min-w-0 flex-1 truncate">
                {p.name} <GradeChip grade={p.grade} />
              </span>
              <AnswerChip answer={a.answer} className="shrink-0 text-[13px] max-[899px]:text-[15px]" />
              <button onClick={() => withdraw(a)} aria-label={`Take ${p.name} off`} className="grid h-7 shrink-0 place-items-center rounded-control px-2 text-ink-3 hover:bg-panel hover:text-ink max-[899px]:h-11 max-[899px]:px-3">
                Remove
              </button>
            </div>
          ) : (
            <label key={p.personId} data-row={i} className={cn("flex min-h-8 cursor-pointer items-center gap-3 rounded-control px-2 text-[13px] hover:bg-panel max-[899px]:min-h-11 max-[899px]:text-[16px]", here)}>
              <input type="checkbox" checked={picked.has(p.personId)} onChange={() => toggle(p.personId)} tabIndex={-1} className="size-4 accent-[var(--accent)]" />
              <span className="min-w-0 flex-1 truncate">
                {p.name} <GradeChip grade={p.grade} />
              </span>
              {p.role === "staff" && <span className="text-ink-3">Staff</span>}
            </label>
          );
        })}
      </div>
      {sure && (
        <p role="status" className="px-4 pb-1 text-ink-2 max-[899px]:px-5 max-[899px]:text-[15px]">
          This asks {picked.size} people, and texts the ones who opted in.
        </p>
      )}
      {overflow > 0 && (
        <p role="status" className="px-4 pb-1 text-ink-2 max-[899px]:px-5 max-[899px]:text-[15px]">
          {left === 0 ? `This shift is full, so Add to shift puts ${picked.size === 1 ? "them" : `all ${picked.size}`} on the waitlist.` : `${left} ${left === 1 ? "seat is" : "seats are"} left, so Add to shift seats ${left} and waitlists ${overflow}.`}
        </p>
      )}
      <div className="flex items-center justify-end gap-3 p-3 max-[899px]:p-5">
        <Button variant="quiet" size="sheet" onClick={onClose} className="max-[899px]:w-auto">
          Done
        </Button>
        <Button variant="outline" size="sheet" disabled={picked.size === 0} onClick={addNow}>
          Add to shift
        </Button>
        <Button variant="primary" size="sheet" disabled={picked.size === 0} onClick={send}>
          {picked.size ? `${sure ? "Yes, ask" : "Ask"} ${picked.size}` : "Ask"}
        </Button>
      </div>
    </div>
  );
}
