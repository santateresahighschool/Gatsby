"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { changeMyGrade } from "./actions";

// The grade row of the Account sheet. Tap it to pick again, for a student who joined with the wrong grade.
export function GradeRow({ grade, onDone }: { grade: number | null; onDone: () => void }) {
  const [picking, setPicking] = useState(grade === null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const pick = (g: number) =>
    start(async () => {
      if (g === grade) return onDone();
      const r = await changeMyGrade(g);
      if (!r.ok) return setError(r.error);
      setError("");
      setPicking(false);
      onDone();
      router.refresh();
    });
  if (!picking)
    return (
      <button
        type="button"
        onClick={() => setPicking(true)}
        className="num flex min-h-[52px] w-full items-center justify-between rounded-sheet bg-panel px-4 py-3 text-left active:opacity-60"
      >
        <span className="text-ink-2">Grade {grade}</span>
        <span className="pl-3 text-ink-3">Change</span>
      </button>
    );
  return (
    <div className="rounded-sheet bg-panel px-4 py-3">
      <p id="grade-pick" className="text-ink-2">Your grade</p>
      <div role="radiogroup" aria-labelledby="grade-pick" className="mt-2 grid grid-cols-4 gap-2">
        {[9, 10, 11, 12].map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={grade === g}
            disabled={busy}
            onClick={() => pick(g)}
            className={cn("num h-11 rounded-full border text-[16px] font-medium active:opacity-60", grade === g ? "border-ink bg-ink text-bg" : "border-line bg-bg text-ink")}
          >
            {g}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-[15px] text-bad">{error}</p>}
    </div>
  );
}
