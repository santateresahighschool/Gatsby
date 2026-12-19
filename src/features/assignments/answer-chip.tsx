import type { AssignAnswer } from "@/db/types";
import { cn } from "@/lib/cn";

const WORD: Record<AssignAnswer, string> = { pending: "Waiting", yes: "Yes", no: "No", maybe: "Maybe" };
const DOT: Record<AssignAnswer, string> = { pending: "bg-ink-3", yes: "bg-ok", no: "bg-bad", maybe: "bg-warn" };

// A status is a dot and a word, never color alone.
export function AnswerChip({ answer, className }: { answer: AssignAnswer; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-ink-2", className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", DOT[answer])} />
      {WORD[answer]}
    </span>
  );
}
