"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { buzz } from "@/lib/device";
import { pictureOf } from "@/features/kiosk/check-words";
import { scanError } from "./check-in-result";
import { tapWord } from "./word-action";

export type WordChoices = { shiftId: string; choices: string[] };

// Four pictures; the one the adviser is showing checks the student in (or out). A wrong tap says how many tries are left.
export function WordPicker({ shiftId, choices, tone = "light" }: WordChoices & { tone?: "light" | "accent" }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();

  function tap(word: string) {
    if (busy) return;
    setPicked(word);
    setProblem("");
    buzz();
    start(async () => {
      const r = await tapWord(shiftId, word);
      if (r.ok) return router.replace(`/check-in?r=${r.status}`);
      setPicked(null);
      if (r.error === "wrong_word") {
        setProblem(r.left ? "Not that one. One try left." : "Not that one. Ask your adviser.");
        // The adviser may have rotated the picture since this page loaded; the right choices are worth more than a second wrong guess.
        router.refresh();
      }
      else if (r.error === "rate_limited") setProblem("Too many wrong taps. Ask your adviser.");
      else if (["not_signed_up", "waitlisted", "no_shift", "wrong_room", "no_word", "paused"].includes(r.error)) router.replace(`/check-in?r=error:${r.error}`);
      else setProblem(scanError(r.error));
    });
  }

  return (
    <div>
      <div role="group" aria-label="Tap the picture on the screen" className="grid grid-cols-2 gap-3">
        {choices.map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => tap(w)}
            disabled={busy}
            aria-label={w}
            className={cn(
              "flex h-[112px] flex-col items-center justify-center gap-1 rounded-sheet border transition-[transform,background-color] active:scale-[0.97] disabled:pointer-events-none",
              tone === "accent" ? "border-white/40 bg-white/10" : "border-line bg-bg",
              picked === w && (tone === "accent" ? "bg-white/30" : "border-accent bg-wash"),
            )}
          >
            <span aria-hidden className="text-[56px] leading-none">{pictureOf(w)}</span>
            <span className={cn("text-[15px]", tone === "accent" ? "text-white/90" : "text-ink-2")}>{w}</span>
          </button>
        ))}
      </div>
      {problem && (
        <p role="alert" className="mt-3 text-bad">
          {problem}
        </p>
      )}
    </div>
  );
}
