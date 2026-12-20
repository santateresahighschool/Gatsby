"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { Switch } from "@/ui/switch";
import { cn } from "@/lib/cn";
import { touchFirst } from "@/lib/keyboard-inset";
import { useSchoolClock } from "@/lib/school-clock";
import { useFlag } from "@/features/settings/use-flags";
import { MenuItem, Popover } from "@/features/teacher/popover";
import { useTeacher, type Draft } from "@/features/teacher/store";
import { SERIES, expand, preview } from "./series";
import { useMod } from "@/lib/device";
import { defaultTimes, endFor, problem } from "./shift-draft";

export function CreateShift() {
  const { creating, closeCreate } = useTeacher();
  return (
    <Dialog open={creating.open} onOpenChange={(v) => !v && closeCreate()} title="New shift" sheet top="14vh" className="teacher w-[min(600px,calc(100vw-32px))]">
      <Form />
    </Dialog>
  );
}

function Form() {
  const mod = useMod();
  const { creating, createShifts, closeCreate } = useTeacher();
  const recurring = useFlag("recurring");
  const clock = useSchoolClock();
  const [d, setD] = useState<Draft>(() => {
    const date = creating.prefill.date ?? clock.now().date;
    return {
      title: "",
      date,
      ...defaultTimes(date, clock.now().date, clock.now().time),
      capacity: 12,
      location: "",
      creditRule: "actual",
      series: "none",
      ...creating.prefill,
    };
  });
  const [another, setAnother] = useState(false);
  const title = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));
  const [capText, setCapText] = useState(String(d.capacity));
  const today = clock.now().date;
  const why = problem(d, today, clock.now().time);

  function submit() {
    // Read the clock again: the form may have sat open while the shift's time went by.
    if (problem(d, clock.now().date, clock.now().time)) return;
    createShifts(d);
    if (another) {
      set("title", "");
      title.current?.focus();
    } else closeCreate();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && submit()}
    >
      <input
        ref={title}
        autoFocus={!touchFirst()}
        value={d.title}
        onChange={(e) => set("title", e.target.value)}
        placeholder="Shift title"
        aria-label="Shift title"
        className="h-14 w-full bg-transparent px-5 text-[17px] max-[899px]:text-[16px] font-medium outline-none placeholder:text-ink-3"
      />
      <div className="flex flex-wrap gap-1.5 px-5 pb-5 max-[899px]:grid max-[899px]:grid-cols-2 max-[899px]:gap-2">
        <Field label="Date">
          <input type="date" min={today} value={d.date} onChange={(e) => set("date", e.target.value)} className="num w-[128px] bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none" />
        </Field>
        <Field label="Start">
          <input type="time" value={d.start} onChange={(e) => setD((p) => ({ ...p, start: e.target.value, end: endFor(p.start, p.end, e.target.value) }))} className="num w-[112px] bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none" />
        </Field>
        <Field label="End">
          <input type="time" value={d.end} onChange={(e) => set("end", e.target.value)} className="num w-[112px] bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none" />
        </Field>
        <Field label="Capacity">
          <input
            type="number"
            min={1}
            value={capText}
            onChange={(e) => {
              setCapText(e.target.value);
              set("capacity", e.target.value === "" ? NaN : Number(e.target.value));
            }}
            onBlur={() => {
              if (capText !== "") return;
              setCapText("12");
              set("capacity", 12);
            }}
            className="num w-14 bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none"
          />
        </Field>
        <Field label="Location" className="max-[899px]:col-span-2">
          <input
            value={d.location}
            onChange={(e) => set("location", e.target.value)}
            placeholder="Add"
            className="w-40 bg-transparent max-[899px]:w-full max-[899px]:min-w-0 max-[899px]:text-[16px] outline-none placeholder:text-ink-3"
          />
        </Field>
        {recurring && (
          <Menu
            label="Series"
            value={SERIES.find((s) => s.id === d.series)!.label}
            options={SERIES}
            current={d.series}
            onPick={(v) => set("series", v)}
          />
        )}
        <Menu
          label="Credit"
          value={d.creditRule === "fixed" ? "Fixed" : "Actual"}
          options={[
            { id: "fixed", label: "Fixed" },
            { id: "actual", label: "Actual" },
          ]}
          current={d.creditRule}
          onPick={(v) => set("creditRule", v)}
          className={!recurring ? "max-[899px]:col-span-2" : undefined}
        />
        {recurring && d.series !== "none" && <p className="basis-full text-[13px] text-ink-3 max-[899px]:col-span-2">{preview(expand(d.date, d.series))}</p>}
      </div>
      {why && (
        <p role="status" className="border-t border-line px-5 py-2 text-[13px] text-ink-2">
          {why}
        </p>
      )}
      <div className="flex h-14 items-center gap-5 border-t border-line px-5 max-[899px]:sticky max-[899px]:bottom-0 max-[899px]:bg-bg">
        <label className="ml-auto flex items-center gap-2 text-[13px] text-ink-2">
          <Switch checked={another} onChange={setAnother} label="Create another" />
          Create another
        </label>
        <Button type="submit" variant="primary" size="md" disabled={!!why}>
          Create shift
          <Kbd className="border-white/25 bg-transparent text-white/70 max-[899px]:hidden">{mod}↵</Kbd>
        </Button>
      </div>
    </form>
  );
}

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("flex h-7 max-[899px]:h-11 items-center gap-1.5 rounded-control border border-line px-2 text-[12px] hover:bg-panel focus-within:border-accent", className)}>
      <span className="text-ink-3">{label}</span>
      {children}
    </label>
  );
}

function Menu<T extends string>({
  label,
  value,
  options,
  current,
  onPick,
  className,
}: {
  className?: string;
  label: string;
  value: string;
  options: { id: T; label: string }[];
  current: T;
  onPick: (v: T) => void;
}) {
  return (
    <Popover
      rootClassName={className}
      trigger={(open, toggle) => (
        <button
          type="button"
          onClick={toggle}
          className={cn("flex h-7 max-[899px]:h-11 items-center gap-1.5 rounded-control border border-line px-2 text-[12px] hover:bg-panel", open && "bg-panel", "max-[899px]:w-full")}
        >
          <span className="text-ink-3">{label}</span>
          {value}
          <ChevronDown size={12} strokeWidth={1.5} className="text-ink-3 max-[899px]:ml-auto" />
        </button>
      )}
    >
      {(close) =>
        options.map((o) => (
          <MenuItem
            key={o.id}
            active={o.id === current}
            onClick={() => {
              onPick(o.id);
              close();
            }}
          >
            {o.label}
          </MenuItem>
        ))
      }
    </Popover>
  );
}
