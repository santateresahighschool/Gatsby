"use client";

import { useState, useTransition } from "react";
import { Button } from "@/ui/button";
import type { JoinGroup } from "@/db/types";
import { joinWithLink } from "./actions";

const GRADES = [9, 10, 11, 12];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];
const field = "h-11 w-full rounded-full border border-line bg-bg px-4 text-base text-ink placeholder:text-ink-3";
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// One screen to join: a student confirms a name, taps a grade, optionally a class period and any groups the adviser made.
// A member sees "Open" because the link has nothing left to confirm.
export function JoinForm({ token, name, kind, member, email, defaultName = "", groups = [] }: { token: string; name: string; kind: "student" | "staff"; member: boolean; email: string; defaultName?: string; groups?: JoinGroup[] }) {
  const [who, setWho] = useState(defaultName);
  const [grade, setGrade] = useState<number | null>(null);
  const [period, setPeriod] = useState<number | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [busy, start] = useTransition();
  const needsGrade = kind === "student" && !member;
  const nameOk = clean(who).length >= 2;
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const go = () =>
    start(async () => {
      // A success redirects, so only a refusal comes back here.
      const r = await joinWithLink(token, grade, member ? null : clean(who), period, picked);
      if (r && !r.ok) {
        setError(r.error);
        setCode(r.code ?? "");
      }
    });

  return (
    <div className="flex flex-col gap-4">
      {!member && (
        <div className="flex flex-col gap-2">
          <label htmlFor="join-name" className="text-[15px] text-ink-2">
            Your name
          </label>
          <input
            id="join-name"
            name="name"
            autoComplete="name"
            maxLength={80}
            placeholder="First and last name"
            value={who}
            onChange={(e) => setWho(e.target.value)}
            className={field}
          />
        </div>
      )}
      {needsGrade && <p id="join-grade" className="text-center text-[17px]">What grade are you in?</p>}
      {needsGrade && (
        <div role="radiogroup" aria-labelledby="join-grade" className="grid grid-cols-4 gap-2">
          {GRADES.map((g) => (
            <Button
              key={g}
              role="radio"
              aria-checked={grade === g}
              variant={grade === g ? "ink" : "outline"}
              size="lg"
              onClick={() => setGrade(g)}
            >
              {g}
            </Button>
          ))}
        </div>
      )}
      {needsGrade && (
        <>
          <p id="join-period" className="text-center text-[17px]">Which period is your ASB class?</p>
          <div role="radiogroup" aria-labelledby="join-period" className="grid grid-cols-7 gap-1.5">
            {PERIODS.map((n) => (
              <Button
                key={n}
                role="radio"
                aria-checked={period === n}
                variant={period === n ? "ink" : "outline"}
                size="pill"
                className="px-0"
                onClick={() => setPeriod(period === n ? null : n)}
              >
                {n}
              </Button>
            ))}
          </div>
        </>
      )}
      {needsGrade && groups.length > 0 && (
        <>
          <p id="join-groups" className="text-center text-[17px]">Are you in any of these?</p>
          <div role="group" aria-labelledby="join-groups" className="flex flex-wrap justify-center gap-2">
            {groups.map((g) => (
              <Button key={g.id} aria-pressed={picked.includes(g.id)} variant={picked.includes(g.id) ? "ink" : "outline"} size="pill" className="w-auto" onClick={() => toggle(g.id)}>
                {g.name}
              </Button>
            ))}
          </div>
        </>
      )}
      <Button variant="ink" size="lg" pending={busy} disabled={!member && (!nameOk || (needsGrade && grade === null))} onClick={go}>
        {member ? `Open ${name}` : `Join ${name}`}
      </Button>
      {error && (
        <p role="alert" className="text-center text-[15px] text-ink-2">
          {code === "domain_not_allowed" ? `${email} can't join ${name}. Use your school email.` : error}
        </p>
      )}
    </div>
  );
}
