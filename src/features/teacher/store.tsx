"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { CreditRule, HoursEntry, Shift, ShiftWithCounts, SignupRow, StudentWithHours } from "@/db/types";
import { cancelShift as saveCancel, createShifts as saveShifts, deleteShift as saveDelete, editShift as saveEdit, undoCancel, undoShifts } from "@/features/calendar/actions";
import { expand, headsUp, span, type Series } from "@/features/calendar/series";
import { toast } from "@/ui/toast";
import { write } from "@/lib/write";
import { useWrites } from "./use-writes";

export type { Series };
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
export type ShiftEdit = Pick<Shift, "title" | "date" | "start" | "end" | "capacity" | "location">;
export type StudentRow = StudentWithHours & { goal: number };
export type RowActions = { present: () => void; absent: () => void };

type Store = {
  goal: number;
  shifts: ShiftWithCounts[];
  signups: SignupRow[];
  students: StudentRow[];
  extraLedger: Record<string, HoursEntry[]>;
  reviewCount: number;
  setRequestCount: (n: number) => void;
  mark: (ids: string[], to: "present" | "absent", quiet?: boolean) => Promise<boolean>;
  remove: (ids: string[]) => void;
  move: (ids: string[], shiftId: string) => void;
  addToShift: (studentIds: string[], shiftId: string) => Promise<boolean>;
  addHours: (studentIds: string[], delta: number, reason: string) => void;
  setTime: (id: string, key: "checkedIn" | "checkedOut", v: string) => void;
  setGrade: (id: string, grade: number) => void;
  setName: (id: string, name: string) => void;
  createShifts: (d: Draft) => void;
  editShift: (shift: Shift, to: ShiftEdit, siblings?: string[]) => void; // siblings: the event's other shifts, renamed with it
  cancelShift: (shift: Shift, reason: string) => void;
  deleteShift: (shift: Shift) => void;
  addLedger: (studentId: string, delta: number, reason: string) => void;
  creating: { open: boolean; prefill: Partial<Draft> };
  openCreate: (prefill?: Partial<Draft>) => void;
  setCreateDate: (date: string | null) => void;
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

export function TeacherProvider({
  goal,
  shifts: baseShifts,
  signups: baseSignups,
  students: baseStudents,
  requests: baseRequests = 0,
  children,
}: {
  goal: number;
  shifts: ShiftWithCounts[];
  signups: SignupRow[];
  students: StudentWithHours[];
  requests?: number;
  children: React.ReactNode;
}) {
  const [made, setMade] = useState<Shift[]>([]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set()); // made shifts an Undo took back, even once the base data carries them
  const [edits, setEdits] = useState<Record<string, Partial<Shift>>>({}); // what the adviser just changed, until fresh server data carries it
  const [seenShifts, setSeenShifts] = useState(baseShifts);
  if (seenShifts !== baseShifts) {
    setSeenShifts(baseShifts);
    setEdits({});
  }
  const [signups, setSignups] = useState(baseSignups);
  const [extraLedger, setExtra] = useState<Record<string, HoursEntry[]>>({});
  const [grades, setGrades] = useState<Record<string, number>>({});
  const [nameOf, setNameOf] = useState<Record<string, string>>({});
  // Fresh server data already carries saved hours, so the local additions are dropped with it.
  const [seenStudents, setSeenStudents] = useState(baseStudents);
  if (seenStudents !== baseStudents) {
    setSeenStudents(baseStudents);
    setExtra({});
  }
  // Student hour requests wait for review too. The Review page reports the live count as the adviser decides them, and fresh server data wins again.
  const [seenRequests, setSeenRequests] = useState(baseRequests);
  const [requestCount, setRequestCount] = useState(baseRequests);
  if (seenRequests !== baseRequests) {
    setSeenRequests(baseRequests);
    setRequestCount(baseRequests);
  }
  const [creating, setCreating] = useState<{ open: boolean; prefill: Partial<Draft> }>({ open: false, prefill: {} });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [hasRowActions, setHasRowActions] = useState(false);
  const rowActions = useRef<RowActions | null>(null);
  const counter = useRef(0);
  const createDate = useRef<string | null>(null); // the day New shift opens on while the calendar is showing a week

  const shifts = useMemo<ShiftWithCounts[]>(() => {
    const have = new Set(baseShifts.map((s) => s.id));
    const all: Shift[] = [...baseShifts, ...made.filter((s) => !have.has(s.id))].filter((s) => !hidden.has(s.id)).map((s) => (edits[s.id] ? { ...s, ...edits[s.id] } : s)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    return all.map((s) => {
      const rows = signups.filter((x) => x.shiftId === s.id);
      return {
        ...s,
        filled: rows.filter((x) => x.slot === "confirmed").length,
        waitlist: rows.filter((x) => x.slot === "waitlist").length,
        checkedIn: rows.filter((x) => x.attendance !== "signed_up" && x.slot === "confirmed").length,
      };
    });
  }, [baseShifts, made, hidden, edits, signups]);

  const students = useMemo<StudentRow[]>(() => {
    const all = baseStudents.map((s) => {
      const extra = (extraLedger[s.id] ?? []).filter((e) => !e.voidedReason).reduce((n, e) => n + e.hours, 0);
      return { ...s, name: nameOf[s.id] ?? s.name, grade: grades[s.id] ?? s.grade, goal, hours: s.hours + extra, rank: 0 };
    });
    all.sort((a, b) => b.hours - a.hours);
    return all.map((s, i) => ({ ...s, rank: i + 1 }));
  }, [baseStudents, extraLedger, grades, nameOf, goal]);

  const names = useMemo(() => Object.fromEntries(students.map((x) => [x.id, x.name])), [students]);
  const gradeOf = useMemo(() => Object.fromEntries(students.map((x) => [x.id, x.grade])), [students]);
  const { mark, remove, move, addToShift, addHours, setTime, setGrade, setName } = useWrites({ signups, setSignups, setExtra, setGrades, setNameOf, shifts, grades: gradeOf, names });

  const createShifts = useCallback((d: Draft) => {
    const title = d.title.trim();
    // `mine` is what this write put on screen; a save swaps its temporary ids for the real ones, so Undo and Redo keep finding them.
    let mine: Shift[] = expand(d.date, d.series).map((date) => ({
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
      label: mine.length === 1 ? `Created ${title}` : `Created ${mine.length} shifts, ${span(dates)}`,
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
        const note = headsUp(r.noSchoolDates, r.minimumDays);
        if (note) toast.info(note);
        return { ok: true };
      },
      undoCommit: async () => (batch ? undoShifts(batch) : { ok: true }),
    });
  }, []);

  // Overlay shifts' fields; revert puts back exactly what was there, so Undo and Redo alternate cleanly.
  const patchShifts = useCallback((ids: string[], patch: Partial<Shift>) => {
    const before = new Map<string, Partial<Shift> | undefined>();
    return {
      apply: () =>
        setEdits((cur) => {
          const next = { ...cur };
          for (const id of ids) {
            before.set(id, cur[id]);
            next[id] = { ...cur[id], ...patch };
          }
          return next;
        }),
      revert: () =>
        setEdits((cur) => {
          const next = { ...cur };
          for (const id of ids) {
            const was = before.get(id);
            if (was) next[id] = was;
            else delete next[id];
          }
          return next;
        }),
    };
  }, []);

  // A title is the event's, so a new one shows on every shift of the event at once.
  const editShift = useCallback(
    (shift: Shift, to: ShiftEdit, siblings: string[] = []) => {
      const title = to.title.trim();
      const next = { ...to, title };
      const same = (k: keyof ShiftEdit) => next[k] === shift[k];
      const patch = Object.fromEntries((Object.keys(next) as (keyof ShiftEdit)[]).filter((k) => !same(k)).map((k) => [k, next[k]])) as Partial<ShiftEdit>;
      if (!Object.keys(patch).length) return;
      const own = patchShifts([shift.id], patch);
      const renamed = patch.title !== undefined ? patchShifts(siblings, { title: patch.title }) : null;
      const apply = () => {
        own.apply();
        renamed?.apply();
      };
      const revert = () => {
        renamed?.revert();
        own.revert();
      };
      let batch = "";
      void write({
        label: `Saved ${title}`,
        key: `shifts:${shift.id}:edit`,
        fail: `Could not save ${shift.title}`,
        apply,
        revert,
        commit: async (id) => {
          batch = id;
          return saveEdit(id, shift.id, { ...patch, from: { date: shift.date, start: shift.start, end: shift.end } });
        },
        undoCommit: async () => (batch ? undoShifts(batch) : { ok: true }),
      });
    },
    [patchShifts],
  );

  const cancelShift = useCallback(
    (shift: Shift, reason: string) => {
      const { apply: mark, revert: unmark } = patchShifts([shift.id], { cancelled: true });
      let gone: SignupRow[] = [];
      let batch = "";
      void write({
        label: `Cancelled ${shift.title}`,
        key: `shifts:${shift.id}:cancel`,
        fail: `Could not cancel ${shift.title}`,
        apply: () => {
          mark();
          setSignups((cur) => {
            gone = cur.filter((r) => r.shiftId === shift.id);
            return cur.filter((r) => r.shiftId !== shift.id);
          });
        },
        revert: () => {
          unmark();
          setSignups((cur) => [...cur, ...gone.filter((g) => !cur.some((r) => r.id === g.id))]);
        },
        commit: async (id) => {
          batch = id;
          return saveCancel(id, shift.id, reason.trim());
        },
        undoCommit: async () => (batch ? undoCancel(batch) : { ok: true }),
      });
    },
    [patchShifts],
  );

  const deleteShift = useCallback((shift: Shift) => {
    let batch = "";
    void write({
      label: `Deleted ${shift.title}`,
      key: `shifts:${shift.id}:delete`,
      fail: `Could not delete ${shift.title}`,
      apply: () => setHidden((cur) => new Set([...cur, shift.id])),
      revert: () => setHidden((cur) => new Set([...cur].filter((x) => x !== shift.id))),
      commit: async (id) => {
        batch = id;
        return saveDelete(id, shift.id);
      },
      undoCommit: async () => (batch ? undoShifts(batch) : { ok: true }),
    });
  }, []);

  const addLedger = useCallback((studentId: string, delta: number, reason: string) => addHours([studentId], delta, reason), [addHours]);

  const openCreate = useCallback((prefill: Partial<Draft> = {}) => setCreating({ open: true, prefill: createDate.current ? { date: createDate.current, ...prefill } : prefill }), []);
  const setCreateDate = useCallback((date: string | null) => {
    createDate.current = date;
  }, []);
  const closeCreate = useCallback(() => setCreating((c) => ({ ...c, open: false })), []);
  const setRowActions = useCallback((a: RowActions | null) => {
    rowActions.current = a;
    setHasRowActions(!!a);
  }, []);
  const runRowAction = useCallback((k: keyof RowActions) => rowActions.current?.[k](), []);

  const reviewCount = useMemo(
    () => signups.filter((r) => r.attendance === "review" || r.attendance === "missing_checkout").length + requestCount,
    [signups, requestCount],
  );

  const value: Store = {
    goal,
    shifts,
    signups,
    students,
    extraLedger,
    reviewCount,
    setRequestCount,
    mark,
    remove,
    move,
    addToShift,
    addHours,
    setTime,
    setGrade,
    setName,
    createShifts,
    editShift,
    cancelShift,
    deleteShift,
    addLedger,
    creating,
    openCreate,
    setCreateDate,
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
