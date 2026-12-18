"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { Attendance, CreditRule, HoursEntry, Shift, ShiftWithCounts, SignupRow, StudentWithHours } from "@/db/types";
import { useSchoolClock } from "@/lib/school-clock";
import { addDays, dayShort, duration, weekdayShort } from "@/lib/time";
import { createShifts as saveShifts, undoShifts } from "@/features/calendar/actions";
import { toast } from "@/ui/toast";
import { write } from "@/lib/write";

export type Series = "none" | "weekly" | "tuth";
export type Draft = {
  title: string;
  date: string;
  start: string;
  end: string;
  capacity: number;
  location: string;
  creditRule: CreditRule;
  series: Series;
};
export type StudentRow = StudentWithHours & { goal: number };
type StudentPatch = { grade?: StudentWithHours["grade"]; goal?: number };
export type RowActions = { present: () => void; absent: () => void };

type Store = {
  clubName: string;
  goal: number;
  shifts: ShiftWithCounts[];
  signups: SignupRow[];
  students: StudentRow[];
  extraLedger: Record<string, HoursEntry[]>;
  reviewCount: number;
  update: (ids: string[], fn: (r: SignupRow) => Partial<SignupRow>, label: string, quiet?: boolean) => () => void;
  mark: (ids: string[], to: Attendance, quiet?: boolean) => () => void;
  remove: (ids: string[]) => void;
  addToShift: (studentIds: string[], shiftId: string) => void;
  createShifts: (d: Draft) => void;
  addLedger: (studentId: string, delta: number, reason: string) => void;
  patchStudent: (id: string, patch: StudentPatch, label: string) => void;
  creating: { open: boolean; prefill: Partial<Draft> };
  openCreate: (prefill?: Partial<Draft>) => void;
  closeCreate: () => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (v: boolean) => void;
  hasRowActions: boolean;
  setRowActions: (a: RowActions | null) => void;
  runRowAction: (k: keyof RowActions) => void;
};

const Ctx = createContext<Store | null>(null);

export function useTeacher() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTeacher outside TeacherProvider");
  return v;
}

const verb: Record<Attendance, string> = {
  signed_up: "signed up",
  here: "here",
  review: "in review",
  missing_checkout: "missing check-out",
  present: "present",
  absent: "absent",
};

function expand(d: Draft): string[] {
  if (d.series === "none") return [d.date];
  if (d.series === "weekly") return [0, 1, 2, 3].map((i) => addDays(d.date, i * 7));
  const out: string[] = [];
  for (let i = 0; i < 28 && out.length < 6; i++) {
    const day = addDays(d.date, i);
    if (["Tue", "Thu"].includes(weekdayShort(day))) out.push(day);
  }
  return out;
}

export function TeacherProvider({
  clubName,
  goal,
  shifts: baseShifts,
  signups: baseSignups,
  students: baseStudents,
  children,
}: {
  clubName: string;
  goal: number;
  shifts: ShiftWithCounts[];
  signups: SignupRow[];
  students: StudentWithHours[];
  children: React.ReactNode;
}) {
  const clock = useSchoolClock();
  const [made, setMade] = useState<Shift[]>([]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set()); // made shifts an Undo took back, even once the base data carries them
  const [signups, setSignups] = useState(baseSignups);
  const [extraLedger, setExtra] = useState<Record<string, HoursEntry[]>>({});
  const [patches, setPatches] = useState<Record<string, StudentPatch>>({});
  const [creating, setCreating] = useState<{ open: boolean; prefill: Partial<Draft> }>({ open: false, prefill: {} });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [hasRowActions, setHasRowActions] = useState(false);
  const rowActions = useRef<RowActions | null>(null);
  const counter = useRef(0);

  const shifts = useMemo<ShiftWithCounts[]>(() => {
    const have = new Set(baseShifts.map((s) => s.id));
    const all: Shift[] = [...baseShifts, ...made.filter((s) => !have.has(s.id))].filter((s) => !hidden.has(s.id)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    return all.map((s) => {
      const rows = signups.filter((x) => x.shiftId === s.id);
      return {
        ...s,
        filled: rows.filter((x) => x.slot === "confirmed").length,
        waitlist: rows.filter((x) => x.slot === "waitlist").length,
        checkedIn: rows.filter((x) => x.attendance !== "signed_up" && x.slot === "confirmed").length,
      };
    });
  }, [baseShifts, made, hidden, signups]);

  const students = useMemo<StudentRow[]>(() => {
    const all = baseStudents.map((s) => {
      const extra = (extraLedger[s.id] ?? []).filter((e) => !e.voidedReason).reduce((n, e) => n + e.hours, 0);
      const p = patches[s.id] ?? {};
      return { ...s, grade: p.grade ?? s.grade, goal: p.goal ?? goal, hours: s.hours + extra, rank: 0 };
    });
    all.sort((a, b) => b.hours - a.hours);
    return all.map((s, i) => ({ ...s, rank: i + 1 }));
  }, [baseStudents, extraLedger, patches, goal]);

  const update = useCallback<Store["update"]>(
    (ids, fn, label, quiet) => {
      const set = new Set(ids);
      const prev = signups.filter((r) => set.has(r.id));
      setSignups((cur) => cur.map((r) => (set.has(r.id) ? { ...r, ...fn(r) } : r)));
      const undo = () => setSignups((cur) => cur.map((r) => prev.find((p) => p.id === r.id) ?? r));
      const redo = () => setSignups((cur) => cur.map((r) => (set.has(r.id) ? { ...r, ...fn(r) } : r)));
      if (!quiet) toast(label, undo, redo);
      return undo;
    },
    [signups],
  );

  const mark = useCallback<Store["mark"]>(
    (ids, to, quiet) => {
      const label = `${ids.length === 1 ? "1 signup" : `${ids.length} signups`} marked ${verb[to]}`;
      return update(
        ids,
        (r) =>
          to === "present"
            ? { attendance: to, credit: r.credit ?? duration(r.shift.start, r.shift.end) }
            : to === "absent"
              ? { attendance: to, credit: undefined }
              : { attendance: to },
        label,
        quiet,
      );
    },
    [update],
  );

  const remove = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      const before = signups;
      const gone = before.filter((r) => set.has(r.id));
      const order = new Map(before.map((r, i) => [r.id, i]));
      const drop = () => setSignups((cur) => cur.filter((r) => !set.has(r.id)));
      drop();
      toast(
        gone.length === 1 ? `Removed ${gone[0].student.name}` : `Removed ${gone.length} signups`,
        () =>
          setSignups((cur) => {
            const have = new Set(cur.map((r) => r.id));
            return [...cur, ...gone.filter((r) => !have.has(r.id))].sort((a, b) => order.get(a.id)! - order.get(b.id)!);
          }),
        drop,
      );
    },
    [signups],
  );

  const addToShift = useCallback<Store["addToShift"]>(
    (studentIds, shiftId) => {
      const shift = shifts.find((s) => s.id === shiftId);
      if (!shift) return;
      const have = new Set(signups.filter((r) => r.shiftId === shiftId).map((r) => r.studentId));
      let filled = shift.filled;
      let waiting = shift.waitlist;
      const fresh: SignupRow[] = [...new Set(studentIds)]
        .filter((id) => !have.has(id) && students.some((s) => s.id === id))
        .map((id) => {
          const seat = filled < shift.capacity;
          if (seat) filled++;
          else waiting++;
          return {
            id: `su-new-${++counter.current}`,
            shiftId,
            studentId: id,
            slot: seat ? "confirmed" : "waitlist",
            waitlistPosition: seat ? undefined : waiting,
            attendance: "signed_up",
            student: students.find((s) => s.id === id)!,
            shift,
          };
        });
      if (!fresh.length) return toast(`Already on ${shift.title}`);
      const ids = new Set(fresh.map((r) => r.id));
      setSignups((cur) => [...cur, ...fresh]);
      toast(`Added ${fresh.length === 1 ? fresh[0].student.name : `${fresh.length} students`} to ${shift.title}`, () =>
        setSignups((cur) => cur.filter((r) => !ids.has(r.id))),
      );
    },
    [shifts, signups, students],
  );

  const createShifts = useCallback((d: Draft) => {
    const title = d.title.trim();
    // `mine` is what this write put on screen; a save swaps its temporary ids for the real ones, so Undo and Redo keep finding them.
    let mine: Shift[] = expand(d).map((date) => ({
      id: `sh-new-${++counter.current}`,
      eventId: "",
      title,
      date,
      start: d.start,
      end: d.end,
      capacity: d.capacity,
      location: d.location,
      creditRule: d.creditRule,
      qr: true,
    }));
    const dates = mine.map((s) => s.date);
    const first = mine[0].id;
    let batch = "";
    void write({
      label: mine.length === 1 ? `Created ${title}` : `Created ${mine.length} shifts`,
      key: `shifts:${first}:create`,
      fail: mine.length === 1 ? `Could not create ${title}` : `Could not create ${mine.length} shifts`,
      apply: () => {
        const back = new Set(mine.map((s) => s.id));
        setHidden((cur) => new Set([...cur].filter((x) => !back.has(x))));
        setMade((cur) => {
          const have = new Set(cur.map((s) => s.id));
          return [...cur, ...mine.filter((s) => !have.has(s.id))];
        });
      },
      revert: () => {
        const gone = new Set(mine.map((s) => s.id));
        setHidden((cur) => new Set([...cur, ...gone]));
        setMade((cur) => cur.filter((s) => !gone.has(s.id)));
      },
      commit: async (id) => {
        batch = id;
        const r = await saveShifts(id, { title, dates, start: d.start, end: d.end, capacity: d.capacity, location: d.location, creditRule: d.creditRule });
        if (!r.ok) return r;
        if (r.shiftIds.length === mine.length) {
          const next = new Map(mine.map((s, i) => [s.id, { ...s, id: r.shiftIds[i], eventId: r.eventId }]));
          setMade((cur) => cur.map((s) => next.get(s.id) ?? s));
          mine = mine.map((s) => next.get(s.id)!);
        }
        if (r.noSchoolDates.length) toast.info(`Heads up: ${r.noSchoolDates.map(dayShort).join(", ")} ${r.noSchoolDates.length === 1 ? "is a no-school day" : "are no-school days"}.`);
        return { ok: true };
      },
      undoCommit: async () => (batch ? undoShifts(batch) : { ok: true }),
    });
  }, []);

  const addLedger = useCallback((studentId: string, delta: number, reason: string) => {
    const entry: HoursEntry = {
      id: `h-${studentId}-adj-${++counter.current}`,
      studentId,
      date: clock.now().date,
      label: "Teacher adjustment",
      hours: delta,
      reason,
    };
    setExtra((cur) => ({ ...cur, [studentId]: [entry, ...(cur[studentId] ?? [])] }));
    toast("Hours updated", () =>
      setExtra((cur) => ({ ...cur, [studentId]: (cur[studentId] ?? []).filter((e) => e.id !== entry.id) })),
    );
  }, [clock]);

  const patchStudent = useCallback(
    (id: string, patch: StudentPatch, label: string) => {
      const prev = patches[id];
      setPatches((cur) => ({ ...cur, [id]: { ...cur[id], ...patch } }));
      toast(label, () => setPatches((cur) => ({ ...cur, [id]: prev ?? {} })));
    },
    [patches],
  );

  const openCreate = useCallback((prefill: Partial<Draft> = {}) => setCreating({ open: true, prefill }), []);
  const closeCreate = useCallback(() => setCreating((c) => ({ ...c, open: false })), []);
  const setRowActions = useCallback((a: RowActions | null) => {
    rowActions.current = a;
    setHasRowActions(!!a);
  }, []);
  const runRowAction = useCallback((k: keyof RowActions) => rowActions.current?.[k](), []);

  const reviewCount = useMemo(
    () => signups.filter((r) => r.attendance === "review" || r.attendance === "missing_checkout").length,
    [signups],
  );

  const value: Store = {
    clubName,
    goal,
    shifts,
    signups,
    students,
    extraLedger,
    reviewCount,
    update,
    mark,
    remove,
    addToShift,
    createShifts,
    addLedger,
    patchStudent,
    creating,
    openCreate,
    closeCreate,
    paletteOpen,
    setPaletteOpen,
    helpOpen,
    setHelpOpen,
    hasRowActions,
    setRowActions,
    runRowAction,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
