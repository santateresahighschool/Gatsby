"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import type { GroupWithMembers, StudentWithHours } from "@/db/types";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { Chip } from "@/features/teacher/header";
import { addGroup } from "./group-actions";

// Under the filter chips when a group is picked: who says they are in it and waits for the adviser, and a quick add by name.
export function GroupBand({ group, students, onSet }: { group: GroupWithMembers; students: StudentWithHours[]; onSet: (ids: string[], on: boolean) => void }) {
  const [q, setQ] = useState("");
  const byId = new Map(students.map((s) => [s.id, s]));
  const waiting = group.members.filter((m) => !m.confirmed && byId.has(m.personId));
  const inGroup = new Set(group.members.map((m) => m.personId));
  const needle = q.trim().toLowerCase();
  const matches = needle ? students.filter((s) => !inGroup.has(s.id) && s.name.toLowerCase().includes(needle)).slice(0, 5) : [];
  return (
    <div className="flex flex-col gap-2 border-b border-line/60 px-4 py-3 text-[13px] max-[899px]:px-5 max-[899px]:text-[15px]">
      {waiting.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-2">
              {waiting.length} say they are in {group.name}
            </span>
            <Button size="row" variant="outline" onClick={() => onSet(waiting.map((m) => m.personId), true)}>
              Confirm all
            </Button>
          </div>
          {waiting.map((m) => (
            <div key={m.personId} className="flex items-center justify-between gap-2">
              <span className="truncate">{byId.get(m.personId)?.name}</span>
              <span className="flex shrink-0 gap-1">
                <Button size="row" aria-label={`Confirm ${byId.get(m.personId)?.name}`} onClick={() => onSet([m.personId], true)}>
                  <Check size={14} strokeWidth={1.5} />
                </Button>
                <Button size="row" aria-label={`Remove ${byId.get(m.personId)?.name}`} onClick={() => onSet([m.personId], false)}>
                  <X size={14} strokeWidth={1.5} />
                </Button>
              </span>
            </div>
          ))}
        </div>
      )}
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Add someone to ${group.name}`}
        aria-label={`Add someone to ${group.name}`}
        className="h-7 w-full rounded-control border border-line bg-bg px-2 text-[13px] text-ink placeholder:text-ink-3 max-[899px]:h-11 max-[899px]:text-[16px]"
      />
      {matches.map((s) => (
        <Button
          key={s.id}
          size="row"
          onClick={() => {
            onSet([s.id], true);
            setQ("");
          }}
          className="justify-between px-2 font-normal max-[899px]:h-11"
        >
          <span>{s.name}</span>
          <span className="text-ink-3">Add</span>
        </Button>
      ))}
    </div>
  );
}

// "+ Group" on the filter row: names a new group, and the page refreshes with it.
export function NewGroup() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const create = async () => {
    const r = await addGroup(name);
    if (!r.ok) return setErr(r.error);
    setOpen(false);
    setName("");
    setErr("");
  };
  return (
    <>
      <Chip onClick={() => setOpen(true)} aria-label="New group">
        + Group
      </Chip>
      <Dialog open={open} onOpenChange={setOpen} title="New group" sheet close>
        <form
          className="flex flex-col gap-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <p className="text-[17px]">New group</p>
          <input
            autoFocus
            aria-label="Group name"
            maxLength={40}
            placeholder="ASB exec, class officers, table A"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 w-full rounded-full border border-line bg-bg px-4 text-base text-ink placeholder:text-ink-3"
          />
          {err && (
            <p role="alert" className="text-[15px] text-ink-2">
              {err}
            </p>
          )}
          <Button type="submit" variant="ink" size="lg" disabled={name.trim().length < 2}>
            Make group
          </Button>
        </form>
      </Dialog>
    </>
  );
}
