"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ScanLine } from "lucide-react";
import { cn } from "@/lib/cn";
import { signOut } from "@/features/auth/actions";
import { buzz } from "@/lib/device";
import { clock } from "@/lib/time";
import { Tick } from "@/ui/tick";
import { ADVISER_LINE, fmtDuration, hoursLine, type CheckInResult, type ErrorAction } from "./check-in-result";
import { fmtHoursMinutes } from "./hours-text";
import { WordPicker, type WordChoices } from "./word-picker";

// While a shift of mine is live the adviser can put a picture up or rotate it at any moment, and this page sits outside the shell's
// pull-to-refresh, so it re-reads itself: every 5 s while the tab is visible and online, for at most 10 minutes per visit.
const POLL_MS = 5_000;
const POLL_MAX = 120;
function useLiveRefresh(on: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!on) return;
    let n = 0;
    const tick = () => {
      if (document.visibilityState !== "visible" || navigator.onLine === false || ++n > POLL_MAX) return;
      router.refresh();
    };
    const id = setInterval(tick, POLL_MS);
    const back = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", back);
    };
  }, [on, router]);
}

// The result of a scan, read from the student's real session. Success fills the screen in the accent so it reads across a room;
// "Not checked in" and scan errors stay on white.
export function CheckInDone({ result, who, home, total, goal, word }: { result: CheckInResult; who: { name: string; email: string }; home: string; total: number; goal: number; word?: WordChoices }) {
  const ok = result.kind === "in" || result.kind === "out";
  const [leaving, setLeaving] = useState(false);
  // Checked in (the checkout picture may go up), or not in yet with a shift of mine live (waiting on a picture, or holding stale ones).
  useLiveRefresh(result.kind === "in" || ((result.kind === "none" || result.kind === "error") && !!result.live));
  useEffect(() => {
    if (ok) buzz();
  }, [ok]);
  return (
    <div className={cn("student flex h-dvh flex-col px-6 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+32px)]", ok ? "bg-accent text-white" : "bg-bg text-ink")}>
      <div className="mx-auto flex min-h-0 w-full max-w-[382px] flex-1 flex-col overflow-y-auto py-4 before:flex-[2] after:flex-[3] before:content-[''] after:content-['']">
        {ok ? (
          <div className="rise grid size-[72px] place-items-center rounded-full border-2 border-white">
            <Tick size={34} stroke={1.6} />
          </div>
        ) : (
          <div className="grid size-[72px] place-items-center rounded-full border-2 border-line text-ink-3">
            <ScanLine size={30} strokeWidth={1.5} />
          </div>
        )}
        {result.kind === "in" && (
          <>
            <h1 className="display mt-7 text-[28px] leading-9">Checked in</h1>
            <p className="mt-2">{result.title}</p>
            <p className="num mt-1 opacity-90">{[result.room, clock(result.inTime, true)].filter(Boolean).join(" · ")}</p>
            <p className="num mt-4 text-[20px] font-semibold">{hoursLine(fmtHoursMinutes(total), goal)}</p>
            <p className="mt-1 opacity-90">This shift&apos;s hours add when you check out.</p>
            <SwitchAccount who={who} />
          </>
        )}
        {result.kind === "out" && (
          <>
            <h1 className="display mt-7 text-[28px] leading-9">Checked out</h1>
            <p className="mt-2">{[result.title, result.room].filter(Boolean).join(" · ")}</p>
            <p className="num mt-4 text-[20px] font-semibold">{fmtDuration(result.minutes)}</p>
            <p className="mt-1 opacity-90">Counts once your adviser checks it.</p>
            <Link href="/hours" className="num mt-3 flex min-h-11 w-fit items-center underline underline-offset-4 active:opacity-60">
              {hoursLine(fmtHoursMinutes(total), goal)}
            </Link>
            <SwitchAccount who={who} />
          </>
        )}
        {result.kind === "adviser" && (
          <>
            <h1 className="display mt-6 text-[28px] leading-9">Nothing to check in</h1>
            <p className="mt-4 text-ink-2">{ADVISER_LINE}</p>
          </>
        )}
        {(result.kind === "none" || result.kind === "error") && (
          <>
            <h1 className="display mt-7 text-[28px] leading-9">{result.kind === "none" && !result.live ? "No shift right now" : "Not checked in"}</h1>
            {result.kind === "error" && <p role="alert" className="mt-4 text-bad">{result.message}</p>}
            {result.live && <p className="mt-2 text-ink-2">You&apos;re signed up for: {result.live}</p>}
            {word ? (
              <div className="mt-6">
                <WordPicker {...word} />
              </div>
            ) : (
              result.kind === "none" &&
              (result.live ? (
                <p className="mt-4 text-ink-2">Scan the code at the door, or wait here: a picture shows up when your adviser puts one on the screen.</p>
              ) : (
                <Link href="/shifts" className="mt-6 flex h-11 w-fit items-center rounded-control border border-line px-4 font-medium active:opacity-60">
                  Find a shift
                </Link>
              ))
            )}
          </>
        )}
        {result.kind === "in" && word && (
          <div className="mt-6">
            {leaving ? (
              <>
                <p className="mb-3 font-medium">Tap the picture to check out</p>
                <WordPicker {...word} tone="accent" />
              </>
            ) : (
              <button type="button" onClick={() => setLeaving(true)} className="hit h-11 rounded-full border border-white/50 px-5 font-medium">
                Check out
              </button>
            )}
          </div>
        )}
      </div>
      {result.kind === "adviser" ? (
        <Link href={home} className="mx-auto grid h-[52px] w-full max-w-[382px] shrink-0 place-items-center rounded-sheet bg-ink font-medium text-bg active:opacity-60">
          Back to Gatsby
        </Link>
      ) : result.kind === "error" && result.switchAccount ? (
        <SwitchAccount who={who} primary />
      ) : (
        <DoneButton accent={ok} error={result.kind === "error" ? result.action : undefined} />
      )}
    </div>
  );
}

// Whose account this scan used, with a way out of it. Signing out returns to sign-in and then to /check-in, so a student on a
// borrowed or wrong account can scan again as themselves. Primary is the whole-width button a wrong-account error needs.
function SwitchAccount({ who, primary }: { who: { name: string; email: string }; primary?: boolean }) {
  const first = who.name.trim().split(/\s+/)[0] || who.email;
  return (
    <form action={signOut} className={primary ? "mx-auto w-full max-w-[382px] shrink-0" : "mt-6"}>
      <input type="hidden" name="next" value="/check-in" />
      {primary ? (
        <>
          <p className="mb-3 text-center text-[15px] text-ink-2">Signed in as {first}</p>
          <button type="submit" className="grid h-[52px] w-full place-items-center rounded-sheet bg-ink font-medium text-bg active:opacity-60">
            Switch account
          </button>
        </>
      ) : (
        <p className="text-[15px] opacity-90">
          Signed in as {first}.{" "}
          <button type="submit" className="hit underline underline-offset-2 active:opacity-60">
            Not you? Switch account
          </button>
        </p>
      )}
    </form>
  );
}

// Done goes back to where the student came from, unless they arrived from the camera or the kiosk scan route,
// where going back would land outside the app or replay the scan. A failed scan has a next step instead:
// "Try again" clears the error and shows the camera hint, "Find a shift" opens the shift list, and "Done" (waiting on an adviser) goes to Shifts.
function DoneButton({ accent, error }: { accent: boolean; error?: ErrorAction }) {
  const router = useRouter();
  const done = () => {
    if (error) return router.replace(error === "retry" ? "/check-in" : "/shifts");
    let from: URL | null = null;
    try {
      from = document.referrer ? new URL(document.referrer) : null;
    } catch {}
    const inApp = from && from.origin === location.origin && !/^\/(c|check-in)(\/|$)/.test(from.pathname);
    if (inApp && history.length > 1) router.back();
    else router.replace("/shifts");
  };
  return (
    <button
      type="button"
      onClick={done}
      className={cn(
        "mx-auto grid h-[52px] w-full max-w-[382px] shrink-0 place-items-center rounded-sheet font-medium transition-transform active:scale-[0.98]",
        accent ? "bg-white text-accent" : "bg-ink text-bg",
      )}
    >
      {error === "retry" ? "Try again" : error === "find" ? "Find a shift" : "Done"}
    </button>
  );
}
