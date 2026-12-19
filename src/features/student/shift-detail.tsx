"use client";

import type { ShiftWithCounts } from "@/db";
import { CalendarButton } from "@/features/reminders/calendar-button";
import { RemindToggle } from "@/features/reminders/remind-toggle";
import { Button } from "@/ui/button";
import { toast } from "@/ui/toast";
import { ThreadArc } from "@/ui/wordmark";
import { useSchoolClock } from "@/lib/school-clock";
import { useSetting } from "@/features/settings/use-flags";
import { clock, minutes, range } from "@/lib/time";
import { ordinal, say, type Reason } from "./errors";
import { clashLabel, lengthLabel, whenDay } from "./fmt";
import { checkInLine, earnsLine, opensAt } from "./shift-facts";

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
  /** The student just signed up here: the sheet stays on what happens next. */
  just?: boolean;
  onDone?: () => void;
  onSeeClash?: (shiftId: string) => void;
  /** One tap: drop the clashing shift and take this one. Left out when the clash cannot be dropped from here. */
  onSwitch?: () => void;
  onJoin: (want: "confirmed" | "waitlist") => void;
  onLeave: (signupId: string | undefined, slot: "confirmed" | "waitlist") => void;
};

export function ShiftDetail(p: Props) {
  const sc = useSchoolClock();
  const { shift, entry, left } = p;
  // Nothing else says how check-in works, so a confirmed place carries when it opens and what to tap.
  const opensMin = Number(useSetting("school.checkin_opens_minutes")) || 0;
  const now = sc.now();
  const from = opensAt(shift.start, opensMin);
  const over = shift.date < now.date || (shift.date === now.date && shift.end <= now.time);
  const door = over ? null : checkInLine(clock(from, true), shift.date === now.date && now.time >= from && minutes(now.time) < minutes(shift.end));
  if (p.just && entry?.slot === "confirmed") {
    return (
      <div>
        <h2 className="display text-[20px] leading-[26px]">{"You're in"}</h2>
        <p className="num mt-2 mb-3 break-words text-ink-2">
          {shift.title}, {whenDay(shift.date, sc.tz)}, {range(shift.start, shift.end)}
        </p>
        {door && <p className="mb-3 text-ink-2">{door}</p>}
        <RemindToggle className="mt-2" fallback={<p className="mt-2 mb-3 text-ink-3">Reminders need Gatsby on your Home Screen.</p>} />
        <div className="mt-3">
          <CalendarButton shift={shift} />
        </div>
        <Button size="sheet" variant="primary" onClick={p.onDone}>
          Done
        </Button>
        <Button size="sheet" variant="quiet" className="mt-2 text-bad hover:bg-bad/10 hover:text-bad" disabled={p.pending || !p.online || !entry.id} onClick={() => p.onLeave(entry.id, entry.slot)}>
          Undo
        </Button>
      </div>
    );
  }
  return (
    <div className="relative">
      <h2 tabIndex={-1} data-autofocus={entry ? "" : undefined} className="display min-w-0 break-words pr-16 outline-none text-[20px] leading-[26px] min-[900px]:pr-24">{shift.title}</h2>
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
      {shift.description && <p className="mb-6 break-words whitespace-pre-line text-ink-2">{shift.description}</p>}
      {entry?.slot === "confirmed" && !shift.cancelled && door && <p className="mb-6 text-ink-3">{door}</p>}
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
  onSeeClash,
  onSwitch,
}: Props) {
  const line = failure ? say(failure.reason, clash && clashLabel(clash)) : clash ? say("overlap", clashLabel(clash)) : null;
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
      <Button size="sheet" variant="primary" data-autofocus disabled={pending || !online} onClick={failure.retry}>
        {spin}
        {online ? "Retry" : "Offline"}
      </Button>
    );
  } else if (clash && onSwitch && left > 0) {
    button = (
      <div className="flex flex-col gap-2 min-[900px]:flex-row-reverse">
        <Button size="sheet" variant="primary" data-autofocus disabled={pending || !online} onClick={onSwitch}>
          {spin}
          {online ? "Switch to this shift" : "Offline"}
        </Button>
        {onSeeClash && (
          <Button size="sheet" variant="quiet" onClick={() => onSeeClash(clash.id)}>
            See my shift
          </Button>
        )}
      </div>
    );
  } else if (clash && onSeeClash) {
    button = (
      <Button size="sheet" variant="primary" onClick={() => onSeeClash(clash.id)}>
        See my shift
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
