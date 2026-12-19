"use client";

// The step between "Pull from Canvas" and the column check (ADR 0078): which sections to bring in, all of them to start.
// The first sections are the adviser's own classes, so the common case is one tap on Review.

import { useState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import type { PulledSection, PulledStudent } from "@/features/canvas/roster";

export const pulledSheet = (students: PulledStudent[]) => [["Name", "Email", "Grade", "Period"], ...students.map((s) => [s.name, s.email, "", s.period])];

export function CanvasPick({ students, sections, onReview, onBack }: { students: PulledStudent[]; sections: PulledSection[]; onReview: (rows: PulledStudent[]) => void; onBack: () => void }) {
  const [on, setOn] = useState(() => new Set(sections.map((s) => s.id)));
  const chosen = students.filter((s) => s.sectionId === null || on.has(s.sectionId));
  const flip = (id: number) => setOn((o) => (o.has(id) ? new Set([...o].filter((x) => x !== id)) : new Set(o).add(id)));
  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="flex flex-col gap-1">
        <h2 className="display text-[20px] leading-7">Which classes?</h2>
        <p className="text-[15px] text-ink-2 md:text-[13px]">Canvas lists {students.length} students in {sections.length} sections. Leave out any you do not want on Gatsby.</p>
      </div>
      <div role="group" aria-label="Sections" className="flex flex-wrap gap-2">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={on.has(s.id)}
            onClick={() => flip(s.id)}
            className={cn("inline-flex h-11 items-center gap-2 rounded-control border px-3 text-[15px] md:h-8 md:text-[13px]", on.has(s.id) ? "border-accent bg-panel text-ink" : "border-line text-ink-3 hover:bg-panel")}
          >
            {s.label}
            <span className="num text-ink-3">{s.count}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
        <Button variant="quiet" size="md" onClick={onBack} className="max-[899px]:h-11">
          Back
        </Button>
        <Button variant="primary" size="md" onClick={() => onReview(chosen)} disabled={!chosen.length} className="max-[899px]:h-11 max-[899px]:text-[16px]">
          Review {chosen.length} {chosen.length === 1 ? "student" : "students"}
        </Button>
      </div>
    </div>
  );
}
