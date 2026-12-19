"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { signOut } from "@/features/auth/actions";
import { Button } from "@/ui/button";
import type { JoinGroup } from "@/db/types";
import { joinWithLink } from "./actions";
import { failedCall, joinRefusal, words } from "./errors";
import { arrowTarget, tabStop } from "./roving";
import { missing } from "./missing";

const GRADES = [9, 10, 11, 12];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];
const field = "h-11 w-full rounded-full border border-line bg-bg px-4 text-base text-ink placeholder:text-ink-3";
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// A row of numbered choices that works as one radio group: Tab stops once, arrows move and pick, and `clearable` lets a second tap unpick.
function NumberChoices({ labelledBy, values, picked, onPick, className, size, buttonClass, clearable, idPrefix }: { labelledBy: string; values: number[]; picked: number | null; onPick: (n: number | null) => void; className: string; size: "lg" | "pill"; buttonClass?: string; clearable?: boolean; idPrefix?: string }) {
  const stop = tabStop(picked === null ? -1 : values.indexOf(picked), values.length);
  const key = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const at = Array.from(e.currentTarget.children).indexOf(e.target as HTMLElement);
    const to = arrowTarget(e.key, at, values.length);
    if (to === null) return;
    e.preventDefault();
    onPick(values[to]);
    (e.currentTarget.children[to] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className={className} onKeyDown={key}>
      {values.map((n, i) => (
        <Button
          key={n}
          id={idPrefix ? `${idPrefix}${n}` : undefined}
          type="button"
          role="radio"
          aria-checked={picked === n}
          tabIndex={i === stop ? 0 : -1}
          variant={picked === n ? "ink" : "outline"}
          size={size}
          className={buttonClass}
          onClick={() => onPick(clearable && picked === n ? null : n)}
        >
          {n}
        </Button>
      ))}
    </div>
  );
}

// One screen to join: a student confirms a name, taps a grade, optionally a class period and any groups the adviser made.
// A member sees "Open" because the link has nothing left to confirm.
export function JoinForm({ token, name, kind, member, email, defaultName = "", groups = [] }: { token: string; name: string; kind: "student" | "staff"; member: boolean; email: string; defaultName?: string; groups?: JoinGroup[] }) {
  const [who, setWho] = useState(defaultName);
  const [grade, setGrade] = useState<number | null>(null);
  const [period, setPeriod] = useState<number | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [miss, setMiss] = useState<"name" | "grade" | null>(null);
  const [busy, start] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  // A member with no grade yet (staff or a pending student opening the student link) is refused with bad_grade, and then gets the picker.
  const [askGrade, setAskGrade] = useState(false);
  const needsGrade = kind === "student" && (!member || askGrade);
  // With a keyboard and an empty name, start in the name box. On a phone it would raise the keyboard over the choices.
  useEffect(() => {
    if (!member && !defaultName && matchMedia("(pointer: fine)").matches) nameRef.current?.focus();
  }, [member, defaultName]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  // A refusal can land below the fold on a phone, so bring it into view.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [error]);

  const swap = () =>
    start(async () => {
      const f = new FormData();
      f.set("next", `/join/${token}`);
      await signOut(f);
    });

  const go = () => {
    const m = missing(who, needsGrade, grade, member);
    setMiss(m);
    if (m) {
      (m === "name" ? nameRef.current : document.getElementById("join-grade-9"))?.focus();
      return;
    }
    setError("");
    start(async () => {
      try {
        // A success redirects, so only a refusal comes back here.
        const r = await joinWithLink(token, grade, member ? null : clean(who), period, picked);
        if (r && !r.ok) {
          setError(r.error);
          setCode(r.code ?? "");
          if (r.code === "bad_grade") setAskGrade(true);
        }
      } catch {
        // The call never landed: keep what was typed and say what to tap.
        setCode("");
        setError(failedCall(navigator.onLine, member ? "Open" : "Join"));
      }
    });
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) go();
      }}
      className="flex flex-col gap-4"
    >
      {!member && (
        <div className="flex flex-col gap-2">
          <input
            ref={nameRef}
            id="join-name"
            name="name"
            enterKeyHint="next"
            aria-invalid={miss === "name"}
            autoComplete="name"
            maxLength={80}
            aria-label="Your first and last name"
            placeholder="First and last name"
            value={who}
            onChange={(e) => {
              setWho(e.target.value);
              setMiss(null);
            }}
            className={field}
          />
          {miss === "name" && (
            <p role="alert" className="text-[15px] text-bad">
              {words("bad_name")}
            </p>
          )}
        </div>
      )}
      {needsGrade && <p id="join-grade" className="text-center text-[17px]">What grade are you in?</p>}
      {needsGrade && (
        <NumberChoices
          labelledBy="join-grade"
          idPrefix="join-grade-"
          values={GRADES}
          picked={grade}
          onPick={(g) => {
            setGrade(g);
            setMiss(null);
          }}
          className="grid grid-cols-4 gap-2"
          size="lg"
        />
      )}
      {miss === "grade" && (
        <p role="alert" className="-mt-2 text-center text-[15px] text-bad">
          {words("bad_grade")}
        </p>
      )}
      {needsGrade && (
        <>
          <p id="join-period" className="text-center text-[17px]">Your ASB period (skip if you don&apos;t know)</p>
          <NumberChoices labelledBy="join-period" values={PERIODS} picked={period} onPick={setPeriod} className="grid grid-cols-7 gap-1.5" size="pill" buttonClass="px-0" clearable />
        </>
      )}
      {needsGrade && groups.length > 0 && (
        <>
          <p id="join-groups" className="text-center text-[17px]">Your groups (optional)</p>
          <div role="group" aria-labelledby="join-groups" className="flex flex-wrap justify-center gap-2">
            {groups.map((g) => (
              <Button key={g.id} type="button" aria-pressed={picked.includes(g.id)} variant={picked.includes(g.id) ? "ink" : "outline"} size="pill" className="w-auto" onClick={() => toggle(g.id)}>
                {g.name}
              </Button>
            ))}
          </div>
        </>
      )}
      {error && (
        <div ref={errorRef} role="alert" className="flex flex-col items-center gap-1 text-center text-[15px] text-ink-2">
          <p>{joinRefusal(code, error, { kind, email, school: name })}</p>
          {code === "domain_not_allowed" && (
            <Button type="button" variant="quiet" size="pill" pending={busy} onClick={swap} className="w-auto underline underline-offset-2">
              Use a different email
            </Button>
          )}
        </div>
      )}
      <Button type="submit" variant="ink" size="lg" pending={busy}>
        {member ? `Open ${name}` : `Join ${name}`}
      </Button>
    </form>
  );
}
