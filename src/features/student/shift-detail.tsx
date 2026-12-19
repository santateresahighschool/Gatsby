"use client";

import type { ShiftWithCounts } from "@/db";
import { CalendarButton } from "@/features/reminders/calendar-button";
import { Button } from "@/ui/button";
import { toast } from "@/ui/toast";
import { ThreadArc } from "@/ui/wordmark";
import { useSchoolClock } from "@/lib/school-clock";
import { range } from "@/lib/time";
import { ordinal, say, type Reason } from "./errors";
import { lengthLabel, whenDay } from "./fmt";
import { earnsLine } from "./shift-facts";

export type Entry = { id?: string; slot: "confirmed" | "waitlist"; position?: number };
export type Failure = { shiftId: string; reason: Reason; retry?: () => void };

// The phone's share sheet with a link that opens this shift; where there is none, the link is copied.
async function share(s: ShiftWithCounts) {
  const url = `${location.origin}/shifts?open=${s.id}`;
  try {
    if (navigator.share) return await navigator.share({ title: s.title, url });
    await navigator.clipboard.writeText(url);
    toast("Link copied");
  } catch {}
}

type Props = {
  shift: ShiftWithCounts;
  entry?: Entry;
  left: number;
  waitlist: boolean;
  online: boolean;
  pending: boolean;
  late: boolean;
  clash?: ShiftWithCounts;
  failure: Failure | null;
  onJoin: (want: "confirmed" | "waitlist") => void;
  onLeave: (signupId: string | undefined, slot: "confirmed" | "waitlist") => void;
};

export function ShiftDetail(p: Props) {
  const sc = useSchoolClock();
  const { shift, entry, left } = p;
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <h2 className="display min-w-0 break-words text-[20px] leading-[26px]">{shift.title}</h2>
        <button type="button" onClick={() => share(shift)} className="-mt-3 -mr-2 flex h-11 shrink-0 items-center px-2 font-medium text-accent active:opacity-60 min-[900px]:mt-0 min-[900px]:mr-8 min-[900px]:h-[26px]">
          Share
        </button>
      </div>
      <div className="num mt-5 mb-6 flex flex-col gap-1 break-words">
        <p>
          {whenDay(shift.date, sc.tz)}, {range(shift.start, shift.end)} · {lengthLabel(shift.start, shift.end)}
        </p>
        {shift.location && <p>{shift.location}</p>}
        <p>
          {shift.cancelled ? (
            "Cancelled by your adviser"
          ) : entry?.slot === "waitlist" ? (
            `Waitlist, you're ${ordinal(entry.position ?? 1)}`
          ) : entry ? (
            <span className="font-medium text-accent">{"You're in"}</span>
          ) : left <= 0 ? (
            `Full, ${shift.capacity} of ${shift.capacity} taken`
          ) : (
            `${left} of ${shift.capacity} left`
          )}
        </p>
        <p className="text-ink-3">{earnsLine(shift.creditRule, shift.fixedHours)}</p>
      </div>
      {shift.description && <p className="mb-6 line-clamp-3 break-words text-ink-2">{shift.description}</p>}
      <Actions {...p} />
    </div>
  );
}

function Actions({
  shift,
  entry,
  left,
  waitlist,
  online,
  pending,
  late,
  clash,
  failure,
  onJoin,
  onLeave,
}: Props) {
  const line = failure ? say(failure.reason, clash?.title) : clash ? say("overlap", clash.title) : null;
  const spin = late ? <ThreadArc className="size-5" /> : null;
  let button: React.ReactNode;
  if (shift.cancelled) return null;
  if (entry) {
    button = (
      <Button size="sheet" variant="quiet" className="text-bad hover:bg-bad/10 hover:text-bad" disabled={pending || !online || !entry.id} onClick={() => onLeave(entry.id, entry.slot)}>
        {spin}
        {!online ? "Offline" : entry.slot === "waitlist" ? "Leave waitlist" : "Drop"}
      </Button>
    );
  } else if (failure?.retry) {
    button = (
      <Button size="sheet" variant="primary" disabled={pending || !online} onClick={failure.retry}>
        {spin}
        {online ? "Retry" : "Offline"}
      </Button>
    );
  } else {
    const full = left <= 0;
    const label = !online ? "Offline" : !full ? "Sign up" : waitlist ? `Join waitlist · you'd be ${ordinal(shift.waitlist + 1)}` : "Full";
    button = (
      <Button size="sheet" variant="primary" disabled={pending || !online || !!clash || (full && !waitlist)} onClick={() => onJoin(full ? "waitlist" : "confirmed")}>
        {spin}
        {label}
      </Button>
    );
  }
  return (
    <>
      {line && (
        <p role="alert" className="mb-3 text-ink-2">
          {line}
        </p>
      )}
      <div className="min-[900px]:flex min-[900px]:items-center min-[900px]:justify-end min-[900px]:gap-3">
        {entry?.slot === "confirmed" && entry.id && <CalendarButton shift={shift} />}
        {button}
      </div>
    </>
  );
}
