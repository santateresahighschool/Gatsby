"use client";

import { useState } from "react";
import type { SchoolProfile } from "@/db/types";
import { cn } from "@/lib/cn";
import { write } from "@/lib/write";
import { useSetSchoolIdentity } from "@/features/teacher/school-identity";
import { TimezoneField } from "@/features/schools/timezone-field";
import { saveSchoolProfile } from "./actions";

type Saved = { name: string; timezone: string };

const row = "flex min-h-11 items-center justify-between gap-3 rounded-control px-2 py-1 text-[15px] min-[900px]:min-h-9 min-[900px]:text-[13px]";
// Below 768 the editable rows stack, label over a full-width field, so a long school name never clips.
const stack = "max-md:flex-col max-md:items-stretch max-md:gap-1 max-md:py-3";
const field = "w-full md:w-64 md:shrink-0";
const input = "h-11 w-full rounded-control border border-line bg-bg px-2 text-[16px] text-ink outline-none focus:border-accent min-[900px]:h-8 min-[900px]:text-[13px]";
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// The school's own facts (ADR 0054): name and time zone save through update_school_profile with Undo; the email
// domains decide who may join, so only an operator changes them (ADR 0039) and they show read-only here.
export function SchoolSection({ school, lit }: { school: SchoolProfile; lit: boolean }) {
  const [saved, setSaved] = useState<Saved>({ name: school.name, timezone: school.timezone });
  const [name, setName] = useState(school.name);
  const setIdentity = useSetSchoolIdentity();

  function save(next: Saved) {
    const old = saved;
    if (next.name === old.name && next.timezone === old.timezone) return;
    const commit = (v: Saved) => () => saveSchoolProfile(v.name, v.timezone);
    void write({
      label: next.name !== old.name ? `Renamed the school to ${next.name}` : "Changed the time zone",
      key: "school:profile",
      fail: "Could not save the school",
      apply: () => {
        setSaved(next);
        setName(next.name);
        setIdentity?.({ name: next.name, tz: next.timezone });
      },
      revert: () => {
        setSaved(old);
        setName(old.name);
        setIdentity?.({ name: old.name, tz: old.timezone });
      },
      commit: commit(next),
      undoCommit: commit(old),
    });
  }

  function saveName() {
    const next = clean(name);
    setName(next || saved.name);
    if (!next) return;
    save({ ...saved, name: next });
  }

  // One domain per line, under the label on a phone, so a long one reads whole instead of trailing off.
  const domains = (list: string[], none = "None") => (
    <span className="flex min-w-0 flex-col text-ink-2 [overflow-wrap:anywhere] md:items-end md:text-right">
      {list.length ? list.map((d) => <span key={d}>{d}</span>) : none}
    </span>
  );

  return (
    <section className="mb-8">
      <h2 className="mb-1 px-2 text-[13px] text-ink-3 min-[900px]:text-[12px]">School</h2>
      <div className="divide-y divide-line">
        <div className={cn(row, stack)}>
          <label htmlFor="school-name">Name</label>
          <div className={field}>
            <input
              id="school-name"
              value={name}
              maxLength={80}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") setName(saved.name);
              }}
              className={input}
            />
          </div>
        </div>
        <div
          id="school.timezone"
          data-setting-row="school.timezone"
          data-section="School"
          tabIndex={0}
          className={cn(row, stack, "transition-colors hover:bg-panel focus:bg-panel", lit && "bg-wash hover:bg-wash focus:bg-wash")}
        >
          <label htmlFor="school-timezone">Time zone</label>
          <div className={cn(field, "flex flex-col gap-2")}>
            <TimezoneField id="school-timezone" value={saved.timezone} onChange={(tz) => save({ ...saved, timezone: tz })} className={input} />
          </div>
        </div>
        <div className={cn(row, stack)}>
          <span className="shrink-0">Staff emails</span>
          {domains(school.staffDomains)}
        </div>
        <div className={cn(row, stack)}>
          <span className="shrink-0">Student emails</span>
          {domains(school.studentDomains, "Anyone with a school address who opens your student link")}
        </div>
      </div>
    </section>
  );
}
