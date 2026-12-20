"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { touchFirst } from "@/lib/keyboard-inset";
import { useSchoolClock } from "@/lib/school-clock";
import { useMod } from "@/lib/device";
import { useTeacher } from "@/features/teacher/store";
import type { ShiftWithCounts } from "@/db/types";
import { Field } from "./create-shift";
import { editProblem } from "./shift-draft";

// Tapping a shift on the calendar opens this: change it, cancel it, or delete it while nobody has signed up.
export function EditShift({ shift, onClose }: { shift: ShiftWithCounts | null; onClose: () => void }) {
  return (
    <Dialog open={!!shift} onOpenChange={(v) => !v && onClose()} title="Edit shift" sheet top="14vh" className="teacher w-[min(600px,calc(100vw-32px))]">
      {shift && <Form key={shift.id} shift={shift} onClose={onClose} />}
    </Dialog>
  );
}

function Form({ shift, onClose }: { shift: ShiftWithCounts; onClose: () => void }) {
  const mod = useMod();
  const clock = useSchoolClock();
  const { shifts, editShift, cancelShift, deleteShift } = useTeacher();
  const [d, setD] = useState({ title: shift.title, date: shift.date, start: shift.start, end: shift.end, capacity: shift.capacity, location: shift.location });
  const [capText, setCapText] = useState(String(shift.capacity));
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((p) => ({ ...p, [k]: v }));
  const taken = shift.filled;
  const why = editProblem(d, taken);
  const changed = (Object.keys(d) as (keyof typeof d)[]).some((k) => (k === "title" ? d.title.trim() : d[k]) !== shift[k]);
  // A title belongs to its event, so renaming one shift renames the event's others too, and the form says so.
  const siblings = shift.eventId ? shifts.filter((s) => s.eventId === shift.eventId && s.id !== shift.id).map((s) => s.id) : [];
  const renamesAll = siblings.length > 0 && !!d.title.trim() && d.title.trim() !== shift.title;
  const cancelled = !!shift.cancelled;
  const over = clock.isPast(shift.date, shift.end);
  const empty = shift.filled + shift.waitlist === 0 && !cancelled;

  function save() {
    if (why || !changed || cancelled) return;
    editShift(shift, d, siblings);
    onClose();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && save()}
    >
      <input
        autoFocus={!touchFirst()}
        value={d.title}
        onChange={(e) => set("title", e.target.value)}
        readOnly={cancelled}
        aria-label="Shift title"
        className="h-14 w-full bg-transparent px-5 text-[17px] max-[899px]:text-[16px] font-medium outline-none read-only:text-ink-2"
      />
      <fieldset disabled={cancelled} className="flex flex-wrap gap-1.5 px-5 pb-5 max-[899px]:grid max-[899px]:grid-cols-2 max-[899px]:gap-2">
        <Field label="Date">
          <input type="date" value={d.date} onChange={(e) => set("date", e.target.value)} className="num w-[128px] bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none" />
        </Field>
        <Field label="Start">
          <input type="time" value={d.start} onChange={(e) => set("start", e.target.value)} className="num w-[112px] bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none" />
        </Field>
        <Field label="End">
          <input type="time" value={d.end} onChange={(e) => set("end", e.target.value)} className="num w-[112px] bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none" />
        </Field>
        <Field label="Capacity">
          <input
            type="number"
            min={Math.max(1, taken)}
            value={capText}
            onChange={(e) => {
              setCapText(e.target.value);
              set("capacity", e.target.value === "" ? NaN : Number(e.target.value));
            }}
            className="num w-14 bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none"
          />
        </Field>
        <Field label="Location" className="max-[899px]:col-span-2">
          <input value={d.location} onChange={(e) => set("location", e.target.value)} placeholder="Add" className="w-40 bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none placeholder:text-ink-3" />
        </Field>
      </fieldset>
      {cancelled ? (
        <p role="status" className="border-t border-line px-5 py-2 text-[13px] text-ink-2">
          Cancelled
        </p>
      ) : (
        (why || renamesAll) && (
          <p role="status" className="border-t border-line px-5 py-2 text-[13px] text-ink-2">
            {why || "Renames every shift of this event."}
          </p>
        )
      )}
      {cancelling ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 max-[899px]:sticky max-[899px]:bottom-0 max-[899px]:bg-bg">
          <input
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason"
            aria-label="Reason for cancelling"
            className="h-9 min-w-40 flex-1 rounded-control border border-line bg-transparent px-2 text-[13px] max-[899px]:h-11 max-[899px]:text-[16px] outline-none focus:border-accent placeholder:text-ink-3"
          />
          <Button type="button" size="md" onClick={() => setCancelling(false)}>
            Keep shift
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={!reason.trim()}
            onClick={() => {
              cancelShift(shift, reason);
              onClose();
            }}
          >
            {shift.filled > 0 ? `Cancel and text ${shift.filled}` : "Cancel shift"}
          </Button>
        </div>
      ) : (
        <div className="flex min-h-14 flex-wrap items-center gap-x-4 border-t border-line px-5 max-[899px]:sticky max-[899px]:bottom-0 max-[899px]:bg-bg">
          <Link href={`/teacher/signups?shift=${shift.id}&view=all`} className="flex h-14 items-center text-[13px] font-medium text-ink-2 hover:text-ink max-[899px]:text-[15px]">
            Signups
          </Link>
          {!cancelled && !over && (
            <button type="button" onClick={() => setCancelling(true)} className="flex h-14 items-center text-[13px] font-medium text-ink-2 hover:text-ink max-[899px]:text-[15px]">
              Cancel shift
            </button>
          )}
          {empty && (
            <button
              type="button"
              onClick={() => {
                deleteShift(shift);
                onClose();
              }}
              className="flex h-14 items-center text-[13px] font-medium text-ink-2 hover:text-ink max-[899px]:text-[15px]"
            >
              Delete
            </button>
          )}
          {!cancelled && (
            <Button type="submit" variant="primary" size="md" disabled={!!why || !changed} className="ml-auto">
              Save
              <Kbd className="border-white/25 bg-transparent text-white/70 max-[899px]:hidden">{mod}↵</Kbd>
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
