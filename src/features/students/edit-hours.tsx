"use client";

import { touchFirst } from "@/lib/keyboard-inset";
import { useState } from "react";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { hours } from "@/lib/time";
import { Segmented } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { useMod } from "@/lib/device";

type Mode = "total" | "delta";

export function EditHours({
  open,
  onOpenChange,
  studentId,
  current,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  studentId: string;
  current: number;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Edit hours" sheet top="18vh" className="teacher w-[min(460px,calc(100vw-32px))]">
      <Form studentId={studentId} current={current} close={() => onOpenChange(false)} />
    </Dialog>
  );
}

function Form({ studentId, current, close }: { studentId: string; current: number; close: () => void }) {
  const mod = useMod();
  const { addLedger } = useTeacher();
  const [mode, setMode] = useState<Mode>("total");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");

  const n = value.trim() === "" ? NaN : Number(value);
  const delta = Number.isFinite(n) ? Math.round((mode === "total" ? n - current : n) * 100) / 100 : 0;
  const next = Math.round((current + delta) * 100) / 100;
  const valid = delta !== 0 && reason.trim() !== "";

  function submit() {
    if (!valid) return;
    addLedger(studentId, delta, reason.trim());
    close();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && submit()}
      className="flex flex-col gap-3 p-4"
    >
      <Segmented
        items={[
          { id: "total", label: "New total" },
          { id: "delta", label: "Add or subtract" },
        ]}
        value={mode}
        onChange={setMode}
      />
      <input
        autoFocus={!touchFirst()}
        type="number"
        step="any"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={mode === "total" ? hours(current) : "+1.5"}
        aria-label={mode === "total" ? "New total" : "Hours to add or subtract"}
        className="num h-9 max-[899px]:h-11 max-[899px]:text-[16px] w-full rounded-control border border-line bg-bg px-2.5 text-[13px] outline-none placeholder:text-ink-3 focus:border-accent"
      />
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (required)"
        aria-label="Reason"
        className="h-9 max-[899px]:h-11 max-[899px]:text-[16px] w-full rounded-control border border-line bg-bg px-2.5 text-[13px] outline-none placeholder:text-ink-3 focus:border-accent"
      />
      <div className="flex items-center justify-between">
        <span className="num text-ink-3">
          {hours(current)} → {hours(next)}
        </span>
        <Button type="submit" variant="primary" size="md" disabled={!valid}>
          Save
          <Kbd className="border-white/25 bg-transparent text-white/70 max-[899px]:hidden">{mod}↵</Kbd>
        </Button>
      </div>
    </form>
  );
}
