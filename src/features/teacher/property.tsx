"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type Edit =
  | { kind: "select"; options: { value: string; label: string }[]; current: string; onSave: (v: string) => void }
  | { kind: "text" | "number" | "time"; current: string; prefill?: string; onSave: (v: string) => void }
  | { kind: "action"; onClick: () => void };

// Hours typed as 1.5 or 1:30 both mean an hour and a half; anything else is left alone so the caller can refuse it.
function parseHours(v: string) {
  const m = /^\s*(\d+):(\d{1,2})\s*$/.exec(v);
  return m ? String(Math.round((Number(m[1]) + Number(m[2]) / 60) * 100) / 100) : v.trim();
}

// A property is a text row that edits in place; there is never a form with a Save button.
export function PropertyRow({
  label,
  children,
  empty,
  edit,
}: {
  label: string;
  children?: React.ReactNode;
  empty?: string;
  edit?: Edit;
}) {
  const [editing, setEditing] = useState(false);
  const has = children !== undefined && children !== null && children !== false && children !== "";
  const shown = has ? children : empty ? <span className="text-ink-3">{empty}</span> : null;
  const commit = (v: string, explicit = true) => {
    setEditing(false);
    // A prefilled time is a suggestion: Enter takes it, leaving the field alone does not.
    if (!explicit && edit && edit.kind !== "action" && v === (edit.current || ("prefill" in edit ? edit.prefill : edit.current))) return;
    const next = edit && edit.kind === "number" ? parseHours(v) : v;
    if (edit && edit.kind !== "action" && next !== edit.current) edit.onSave(next);
  };

  return (
    <div className="grid min-h-8 grid-cols-[88px_1fr] items-center gap-2">
      <span className="text-[12px] text-ink-3">{label}</span>
      {editing && edit && edit.kind === "select" ? (
        <select
          autoFocus
          value={edit.current}
          onChange={(e) => commit(e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(false))}
          className="h-7 rounded-control border border-line bg-bg px-1.5 text-[13px] outline-none focus:border-accent"
        >
          {edit.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : editing && edit && edit.kind !== "action" ? (
        <input
          autoFocus
          defaultValue={edit.current || ("prefill" in edit ? edit.prefill : undefined)}
          type={edit.kind === "time" ? "time" : "text"}
          inputMode={edit.kind === "number" ? "decimal" : undefined}
          onBlur={(e) => commit(e.target.value, false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(e.currentTarget.value);
            if (e.key === "Escape") {
              e.stopPropagation();
              setEditing(false);
            }
          }}
          className="num h-7 w-full rounded-control border border-line bg-bg px-1.5 text-[13px] outline-none focus:border-accent"
        />
      ) : edit ? (
        <button
          onClick={() => (edit.kind === "action" ? edit.onClick() : setEditing(true))}
          className={cn("-mx-1.5 flex h-7 items-center rounded-control px-1.5 text-left text-[13px] hover:bg-hover")}
        >
          {shown}
        </button>
      ) : (
        <span className="flex h-7 items-center text-[13px]">{shown}</span>
      )}
    </div>
  );
}
