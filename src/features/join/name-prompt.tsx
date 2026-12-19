"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/ui/button";
import { useDeviceChoice } from "@/lib/device";
import { Dialog } from "@/ui/dialog";
import { saveMyProfile } from "./actions";
import { failedCall } from "./errors";
import { missing } from "./missing";

const GRADES = [9, 10, 11, 12];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];
const noop = () => () => {};
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// Asked on the next open by a student who signed in straight from a school address and never saw the join form: a name
// while theirs is still their email, and a grade (with an optional class period) while they have none, because a missing
// grade used to slip past every grade-limited shift. Closing it hides it for the rest of the day on this phone.
export function NamePrompt({ suggestion = "", needsName = true, needsGrade = false }: { suggestion?: string; needsName?: boolean; needsGrade?: boolean }) {
  const today = new Date().toLocaleDateString("sv");
  const [skipped, skip] = useDeviceChoice("gatsby.name-prompt.skipped", "", [today]);
  const [saved, setSaved] = useState(false);
  // The server cannot read the skip, so the sheet waits for the phone instead of flashing open and shut.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const open = ready && !saved && skipped !== today;
  const [who, setWho] = useState(suggestion);
  const [grade, setGrade] = useState<number | null>(null);
  const [period, setPeriod] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const ok = missing(who, needsGrade, grade, !needsName) === null;
  const title = needsGrade ? "Finish joining" : "What should we call you?";
  const save = () =>
    start(async () => {
      setError("");
      try {
        const r = await saveMyProfile(needsName ? clean(who) : null, needsGrade ? grade : null, needsGrade ? period : null);
        if (!r.ok) return setError(r.error);
        setSaved(true);
        router.refresh();
      } catch {
        setError(failedCall(navigator.onLine, "Save"));
      }
    });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && skip(today)} title={title} sheet close>
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) save();
        }}
      >
        {needsName && (
          <input
            aria-label="Your first and last name"
            name="name"
            autoComplete="name"
            maxLength={80}
            placeholder="First and last name"
            value={who}
            onChange={(e) => setWho(e.target.value)}
            className="h-11 w-full rounded-full border border-line bg-bg px-4 text-base text-ink placeholder:text-ink-3"
          />
        )}
        {needsGrade && (
          <>
            <p id="finish-grade" className="text-center text-[17px]">What grade are you in?</p>
            <div role="radiogroup" aria-labelledby="finish-grade" className="grid grid-cols-4 gap-2">
              {GRADES.map((g) => (
                <Button key={g} type="button" role="radio" aria-checked={grade === g} variant={grade === g ? "ink" : "outline"} size="lg" onClick={() => setGrade(g)}>
                  {g}
                </Button>
              ))}
            </div>
            <p id="finish-period" className="text-center text-[17px]">Your ASB period (skip if you don&apos;t know)</p>
            <div role="radiogroup" aria-labelledby="finish-period" className="grid grid-cols-7 gap-1.5">
              {PERIODS.map((n) => (
                <Button key={n} type="button" role="radio" aria-checked={period === n} variant={period === n ? "ink" : "outline"} size="pill" className="px-0" onClick={() => setPeriod(period === n ? null : n)}>
                  {n}
                </Button>
              ))}
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="text-[15px] text-ink-2">
            {error}
          </p>
        )}
        <Button type="submit" variant="ink" size="lg" pending={busy} disabled={!ok}>
          Save
        </Button>
      </form>
    </Dialog>
  );
}
