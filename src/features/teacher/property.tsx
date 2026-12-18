"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type Edit =
  | { kind: "select"; options: { value: string; label: string }[]; current: string; onSave: (v: string) => void }
  | { kind: "text" | "number" | "time"; current: string; onSave: (v: string) => void }
  | { kind: "action"; onClick: () => void };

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
  const commit = (v: string) => {
    setEditing(false);
    if (edit && edit.kind !== "action" && v !== edit.current) edit.onSave(v);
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
          defaultValue={edit.current}
          type={edit.kind === "number" ? "number" : edit.kind === "time" ? "time" : "text"}
          step={edit.kind === "number" ? "any" : undefined}
          onBlur={(e) => commit(e.target.value)}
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
