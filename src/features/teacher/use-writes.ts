"use client";

import { useCallback, useRef, type Dispatch, type SetStateAction } from "react";
import type { HoursEntry, ShiftWithCounts, Signup, SignupRow } from "@/db/types";
import { addHours as saveHours, addSignups, removeSignups, reviewSignups, setTimes, undoSignupBatch, type Skip } from "@/features/signups/actions";
import type { BatchItem } from "@/db/signups";
import { setGrade as saveGrade } from "@/features/students/grade-action";
import { setName as saveName } from "@/features/students/name-action";
import { useSchoolClock } from "@/lib/school-clock";
import { clock as clockText, duration } from "@/lib/time";
import { toast } from "@/ui/toast";
import { wordsFor } from "@/features/signups/words";
import { addedLabel } from "@/features/signups/capacity";
import { moveUp, movedUpText } from "@/features/signups/promote";
import { movedLabel, sibling } from "@/features/signups/move";
import { write } from "@/lib/write";

type Setter<T> = Dispatch<SetStateAction<T>>;
type Deps = {
  signups: SignupRow[];
  setSignups: Setter<SignupRow[]>;
  setExtra: Setter<Record<string, HoursEntry[]>>;
  setGrades: Setter<Record<string, number>>;
  setNameOf: Setter<Record<string, string>>;
  shifts: ShiftWithCounts[];
  grades: Record<string, number | null>;
  names: Record<string, string>;
};

// A row just added still has a temporary id until the database answers; acting on it now would name a row that does not exist yet.
const saving = (ids: string[]) => ids.some((i) => i.startsWith("su-new-")) && (toast.info("Still saving that row. Try again in a second."), true);

const count = (n: number, one: string, many = `${one}s`) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

// Swaps temporary ids for the real ones the database gave back, and drops people it refused.
const swapIn = (items: BatchItem[], rows: SignupRow[]) => {
  const real = new Map(items.map((i) => [i.personId, i]));
  return rows.flatMap((row) => {
    const it = real.get(row.studentId);
    if (!it?.signupId) return [];
    const slot: Signup["slot"] = it.slot === "waitlist" ? "waitlist" : "confirmed";
    return [{ ...row, id: it.signupId, slot, waitlistPosition: slot === "waitlist" ? row.waitlistPosition ?? 1 : undefined }];
  });
};

// Every console write is optimistic: the screen changes at once, the server call follows, and Undo is the server's own undo of that batch.
// Rows the server skipped are put back and named, so the screen never keeps a change the database refused.
export function useWrites({ signups, setSignups, setExtra, setGrades, setNameOf, shifts, grades, names }: Deps) {
  const clock = useSchoolClock();
  const counter = useRef(0);

  const mark = useCallback(
    (ids: string[], to: "present" | "absent", quiet?: boolean): Promise<boolean> => {
      if (saving(ids)) return Promise.resolve(false);
      const set = new Set(ids);
      const prev = signups.filter((r) => set.has(r.id));
      if (!prev.length) return Promise.resolve(false);
      const fn = (r: SignupRow): Partial<SignupRow> => (to === "present" ? { attendance: "present", credit: r.credit ?? duration(r.shift.start, r.shift.end) } : { attendance: "absent", credit: undefined });
      let batch = "";
      return write({
        label: `${prev.length === 1 ? prev[0].student.name : count(ids.length, "signup")} marked ${to}`,
        key: "signups",
        fail: `Could not mark ${count(ids.length, "signup")} ${to}`,
        quiet,
        apply: () => setSignups((cur) => cur.map((r) => (set.has(r.id) ? { ...r, ...fn(r) } : r))),
        revert: () => setSignups((cur) => cur.map((r) => prev.find((p) => p.id === r.id) ?? r)),
        commit: async (id) => {
          const r = await reviewSignups(id, ids, to === "present");
          if (!r.ok) return r;
          batch = r.batchId;
          putBack(r.skipped, prev, setSignups, `could not be marked ${to}`);
          return { ok: true };
        },
        undoCommit: async () => (batch ? undoSignupBatch(batch) : { ok: true }),
      });
    },
    [signups, setSignups],
  );

  const remove = useCallback(
    (ids: string[]) => {
      if (saving(ids)) return;
      const set = new Set(ids);
      const gone = signups.filter((r) => set.has(r.id));
      if (!gone.length) return;
      const order = new Map(signups.map((r, i) => [r.id, i]));
      const back = (rows: SignupRow[]) =>
        setSignups((cur) => {
          const have = new Set(cur.map((r) => r.id));
          return [...cur, ...rows.filter((r) => !have.has(r.id))].sort((a, b) => order.get(a.id)! - order.get(b.id)!);
        });
      let batch = "";
      // Waitlisted rows the database moved up into the freed seats, as they were before the move so Undo can put them back.
      let moved: SignupRow[] = [];
      void write({
        label: gone.length === 1 ? `Removed ${gone[0].student.name}` : `Removed ${gone.length} signups`,
        key: "signups",
        fail: gone.length === 1 ? `Could not remove ${gone[0].student.name}` : `Could not remove ${gone.length} signups`,
        apply: () => setSignups((cur) => moveUp(cur.filter((r) => !set.has(r.id)), moved.map((m) => m.id))),
        revert: () => {
          back(gone);
          if (moved.length) setSignups((cur) => cur.map((r) => moved.find((m) => m.id === r.id) ?? r));
        },
        commit: async (id) => {
          const r = await removeSignups(id, ids);
          if (!r.ok) return r;
          batch = r.batchId;
          const up = r.promoted.filter((p) => !set.has(p));
          if (up.length) {
            moved = signups.filter((s) => up.includes(s.id) && s.slot === "waitlist");
            const said = movedUpText(moved, up);
            setSignups((cur) => moveUp(cur, up));
            if (said) toast.info(said);
          }
          if (r.skipped.length) {
            const skip = new Set(r.skipped.map((s) => s.id));
            back(gone.filter((g) => skip.has(g.id)));
            toast.info(`${count(r.skipped.length, "signup")} could not be removed. ${wordsFor(r.skipped[0].reason)}`);
          }
          return { ok: true };
        },
        undoCommit: async () => (batch ? undoSignupBatch(batch) : { ok: true }),
      });
    },
    [signups, setSignups],
  );

  // New rows for the people not already on `shift`, seated or waitlisted in order, with temporary ids until the database answers.
  const seat = useCallback((shift: ShiftWithCounts, studentIds: string[]) => {
    const have = new Set(signups.filter((r) => r.shiftId === shift.id).map((r) => r.studentId));
    let filled = shift.filled;
    let waiting = shift.waitlist;
    const who = [...new Set(studentIds)].filter((id) => !have.has(id) && id in names);
    const fresh: SignupRow[] = who.map((id) => {
      const seated = filled < shift.capacity;
      if (seated) filled++;
      else waiting++;
      return {
        id: `su-new-${++counter.current}`,
        shiftId: shift.id,
        studentId: id,
        slot: seated ? "confirmed" : "waitlist",
        waitlistPosition: seated ? undefined : waiting,
        attendance: "signed_up",
        student: { id, name: names[id], grade: grades[id] ?? null },
        shift,
      };
    });
    return { who, fresh };
  }, [signups, names, grades]);

  // Move: one toast and one Undo for "add to the new shift, then let go of the old seat". A refused add keeps the old seat;
  // Undo takes back the remove first, then the add, so the student is never on neither shift.
  const move = useCallback(
    (ids: string[], shiftId: string) => {
      if (saving(ids)) return;
      const shift = shifts.find((s) => s.id === shiftId);
      if (!shift) return;
      const set = new Set(ids);
      const gone = signups.filter((r) => set.has(r.id) && r.shiftId !== shiftId);
      const { who, fresh } = seat(shift, gone.map((r) => r.studentId));
      if (!fresh.length) return void toast(`Already on ${shift.title}`);
      const leaving = gone.filter((r) => who.includes(r.studentId));
      const order = new Map(signups.map((r, i) => [r.id, i]));
      let mine = fresh;
      let addBatch = "";
      let removeBatch = "";
      const ours = new Set(who);
      const mineOnScreen = (r: SignupRow) => r.shiftId === shiftId && ours.has(r.studentId);
      const left = new Set(leaving.map((r) => r.id));
      const back = (rows: SignupRow[]) =>
        setSignups((cur) => {
          const have = new Set(cur.map((r) => r.id));
          return [...cur, ...rows.filter((r) => !have.has(r.id))].sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9));
        });
      void write({
        label: movedLabel(fresh.map((r) => r.student.name), shift.title),
        key: "signups",
        fail: `Could not move to ${shift.title}`,
        apply: () => setSignups((cur) => [...cur.filter((r) => !mineOnScreen(r) && !left.has(r.id)), ...mine]),
        revert: () => {
          setSignups((cur) => cur.filter((r) => !mineOnScreen(r)));
          back(leaving);
        },
        commit: async (id) => {
          const a = await addSignups(id, shiftId, who);
          if (!a.ok) return a;
          addBatch = a.batchId;
          // Only people who landed on the new shift let go of the old seat.
          const landed = a.applied > 0 && !a.items.length ? new Set(who) : new Set(a.items.filter((i) => i.signupId).map((i) => i.personId));
          if (a.items.length) mine = swapIn(a.items, mine);
          const stay = leaving.filter((r) => !landed.has(r.studentId));
          setSignups((cur) => [...cur.filter((x) => !mineOnScreen(x)), ...mine]);
          back(stay);
          if (a.skipped.length) toast.info(`${count(a.skipped.length, "student")} could not be moved to ${shift.title}. ${wordsFor(a.skipped[0].reason)}`);
          const drop = leaving.filter((r) => landed.has(r.studentId));
          if (!drop.length) return { ok: true };
          const r = await removeSignups(sibling(id), drop.map((x) => x.id));
          if (!r.ok) {
            back(drop);
            toast.info(`${drop.length === 1 ? drop[0].student.name : count(drop.length, "student")} is now on both shifts. ${r.error}`);
            return { ok: true };
          }
          removeBatch = r.batchId;
          if (r.skipped.length) back(drop.filter((g) => r.skipped.some((s) => s.id === g.id)));
          return { ok: true };
        },
        undoCommit: async () => {
          if (removeBatch) {
            const r = await undoSignupBatch(removeBatch);
            if (!r.ok) return r;
          }
          return addBatch ? undoSignupBatch(addBatch) : { ok: true };
        },
      });
    },
    [shifts, signups, seat, setSignups],
  );

  const addToShift = useCallback(
    (studentIds: string[], shiftId: string): Promise<boolean> => {
      const shift = shifts.find((s) => s.id === shiftId);
      if (!shift) return Promise.resolve(false);
      const { who, fresh } = seat(shift, studentIds);
      if (!fresh.length) return toast(`Already on ${shift.title}`), Promise.resolve(false);
      // `mine` is what this write put on screen; a save swaps the temporary ids for the real ones and drops people the database refused.
      let mine = fresh;
      let batch = "";
      const ours = new Set(who);
      const mineOnScreen = (r: SignupRow) => r.shiftId === shiftId && ours.has(r.studentId);
      return write({
        label: addedLabel(fresh.map((r) => r.student.name), shift.title, fresh.filter((r) => r.slot === "waitlist").length),
        key: "signups",
        fail: `Could not add to ${shift.title}`,
        apply: () => setSignups((cur) => [...cur.filter((r) => !mineOnScreen(r)), ...mine]),
        revert: () => setSignups((cur) => cur.filter((r) => !mineOnScreen(r))),
        commit: async (id) => {
          const r = await addSignups(id, shiftId, who);
          if (!r.ok) return r;
          batch = r.batchId;
          // The write is in; if its new ids could not be read back, the rows stay as shown until the next load.
          if (r.applied > 0 && !r.items.length) return { ok: true };
          mine = swapIn(r.items, mine);
          setSignups((cur) => [...cur.filter((x) => !mineOnScreen(x)), ...mine]);
          if (r.skipped.length) toast.info(`${count(r.skipped.length, "student")} could not be added to ${shift.title}. ${wordsFor(r.skipped[0].reason)}`);
          return { ok: true };
        },
        undoCommit: async () => (batch ? undoSignupBatch(batch) : { ok: true }),
      });
    },
    [shifts, seat, setSignups],
  );

  const addHours = useCallback(
    (studentIds: string[], delta: number, reason: string) => {
      const who = [...new Set(studentIds)].filter((id) => id in names);
      if (!who.length) return;
      const date = clock.now().date;
      let mine: HoursEntry[] = who.map((studentId) => ({ id: `h-${studentId}-adj-${++counter.current}`, studentId, date, label: reason, hours: delta, reason }));
      let batch = "";
      const ours = () => new Set(mine.map((e) => e.id));
      void write({
        label: who.length === 1 ? "Hours updated" : `Hours updated for ${who.length} students`,
        key: who.length === 1 ? `hours:${who[0]}` : "hours:batch",
        fail: "Could not update hours",
        apply: () =>
          setExtra((cur) => {
            const next = { ...cur };
            for (const e of mine) next[e.studentId] = [e, ...(next[e.studentId] ?? []).filter((x) => x.id !== e.id)];
            return next;
          }),
        revert: () => {
          const gone = ours();
          setExtra((cur) => Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, v.filter((e) => !gone.has(e.id))])));
        },
        commit: async (id) => {
          const r = await saveHours(id, who, delta, reason);
          if (!r.ok) return r;
          batch = r.batchId;
          if (r.applied > 0 && !r.items.length) return { ok: true };
          const real = new Map(r.items.map((i) => [i.personId, i.entryId]));
          const before = ours();
          const next = mine.flatMap((e) => (real.get(e.studentId) ? [{ ...e, id: real.get(e.studentId)! }] : []));
          setExtra((cur) => {
            const out = Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, v.filter((e) => !before.has(e.id))]));
            for (const e of next) out[e.studentId] = [e, ...(out[e.studentId] ?? [])];
            return out;
          });
          mine = next;
          if (r.skipped.length) toast.info(`${count(r.skipped.length, "student")} could not get hours. ${wordsFor(r.skipped[0].reason)}`);
          return { ok: true };
        },
        undoCommit: async () => (batch ? undoSignupBatch(batch) : { ok: true }),
      });
    },
    [clock, names, setExtra],
  );

  const setTime = useCallback(
    (id: string, key: "checkedIn" | "checkedOut", v: string) => {
      if (saving([id])) return;
      const row = signups.find((r) => r.id === id);
      if (!row) return;
      const prev = { checkedIn: row.checkedIn, checkedOut: row.checkedOut };
      if (!v && key === "checkedIn") return void toast.error("A check-in cannot be cleared. Set a new time instead.");
      if (!prev.checkedIn && key === "checkedOut") return void toast.error("Set a check-in first.");
      const next = { ...prev, [key]: v || undefined };
      const label = key === "checkedIn" ? "Check-in" : "Check-out";
      void write({
        label: v ? `${label} set to ${clockText(v)}` : `${label} cleared`,
        key: "signups",
        fail: `Could not set ${label.toLowerCase()}`,
        apply: () => setSignups((cur) => cur.map((r) => (r.id === id ? { ...r, ...next } : r))),
        revert: () => setSignups((cur) => cur.map((r) => (r.id === id ? { ...r, ...prev } : r))),
        commit: async () => setTimes(id, row.shift.date, next.checkedIn!, next.checkedOut ?? null),
        // A first check-in creates the session, and nothing takes a session back, so that one has no Undo.
        undoCommit: prev.checkedIn ? async () => setTimes(id, row.shift.date, prev.checkedIn!, prev.checkedOut ?? null) : undefined,
      });
    },
    [signups, setSignups],
  );

  const setGrade = useCallback(
    (id: string, grade: number) => {
      const was = grades[id] ?? null;
      if (was === grade) return;
      const put = (g: number | null) => {
        setGrades((cur) => {
          const rest = { ...cur };
          delete rest[id];
          return g === null ? rest : { ...rest, [id]: g };
        });
        setSignups((cur) => cur.map((r) => (r.studentId === id ? { ...r, student: { ...r.student, grade: g } } : r)));
      };
      void write({
        label: `Grade set to ${grade}`,
        key: `student:${id}:grade`,
        fail: "Could not set the grade",
        apply: () => put(grade),
        revert: () => put(was),
        commit: async () => saveGrade(id, grade),
        undoCommit: was === null ? undefined : async () => saveGrade(id, was),
      });
    },
    [grades, setGrades, setSignups],
  );

  const setName = useCallback(
    (id: string, raw: string) => {
      const name = raw.trim().replace(/\s+/g, " ");
      const was = names[id];
      if (!name || name === was) return;
      const put = (n: string) => {
        setNameOf((cur) => ({ ...cur, [id]: n }));
        setSignups((cur) => cur.map((r) => (r.studentId === id ? { ...r, student: { ...r.student, name: n } } : r)));
      };
      void write({
        label: `Renamed to ${name}`,
        key: `student:${id}:name`,
        fail: "Could not rename",
        apply: () => put(name),
        revert: () => put(was),
        commit: async () => saveName(id, name),
        undoCommit: async () => saveName(id, was),
      });
    },
    [names, setNameOf, setSignups],
  );

  return { mark, remove, move, addToShift, addHours, setTime, setGrade, setName };
}

// Rows the server skipped go back to how they were, and the toast names the reason of the first one.
function putBack(skipped: Skip[], prev: SignupRow[], setSignups: Setter<SignupRow[]>, said: string) {
  if (!skipped.length) return;
  const skip = new Set(skipped.map((s) => s.id));
  setSignups((cur) => cur.map((r) => (skip.has(r.id) ? prev.find((p) => p.id === r.id) ?? r : r)));
  toast.info(`${count(skipped.length, "signup")} ${said}. ${wordsFor(skipped[0].reason)}`);
}
