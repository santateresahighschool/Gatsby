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
    <div className="relative">
      <h2 tabIndex={-1} data-autofocus={entry ? "" : undefined} className="display min-w-0 break-words pr-16 outline-none text-[20px] leading-[26px] min-[900px]:pr-24">{shift.title}</h2>
      <div className="num mt-5 mb-6 flex flex-col gap-1 break-words">
        <p>
          {whenDay(shift.date, sc.tz)}, {range(shift.start, shift.end)} · {lengthLabel(shift.start, shift.end)}
        </p>
        {shift.location && <p>{shift.location}</p>}
        <p>
          {entry?.slot === "waitlist" ? (
            `Waitlist, you're ${ordinal(entry.position ?? 1)}`
          ) : entry ? (
            <span className="font-medium text-accent">{"You're in"}</span>
          ) : left <= 0 ? (
            `Full, ${shift.capacity} of ${shift.capacity} taken`
          ) : (
            `${left} of ${shift.capacity} left`
          )}
        </p>
        <p className="text-ink-3">{shift.creditRule === "actual" ? "Hours count from your scan" : "Everyone gets the same hours"}</p>
      </div>
      <Actions {...p} />
      {/* Signed up: open on the title, so a stray Enter cannot drop the signup. Otherwise open on the main button.
          Share is after the actions in the DOM, so Tab and the opening focus reach the main action first; drawn beside the title. */}
      <button type="button" onClick={() => share(shift)} className="absolute -top-3 -right-2 flex h-11 items-center px-2 font-medium text-accent active:opacity-60 min-[900px]:top-0 min-[900px]:right-8 min-[900px]:h-[26px]">
        Share
      </button>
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
  if (entry) {
    button = (
      <Button size="sheet" variant="quiet" className="text-bad hover:bg-bad/10 hover:text-bad" disabled={pending || !online || !entry.id} onClick={() => onLeave(entry.id, entry.slot)}>
        {spin}
        {!online ? "Offline" : entry.slot === "waitlist" ? "Leave waitlist" : "Drop"}
      </Button>
    );
  } else if (failure?.retry) {
    button = (
      <Button size="sheet" variant="primary" data-autofocus disabled={pending || !online} onClick={failure.retry}>
        {spin}
        {online ? "Retry" : "Offline"}
      </Button>
    );
  } else {
    const full = left <= 0;
    const label = !online ? "Offline" : !full ? "Sign up" : waitlist ? `Join waitlist · you'd be ${ordinal(shift.waitlist + 1)}` : "Full";
    button = (
      <Button size="sheet" variant="primary" data-autofocus disabled={pending || !online || !!clash || (full && !waitlist)} onClick={() => onJoin(full ? "waitlist" : "confirmed")}>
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
