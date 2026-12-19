"use client";

import { useState, useTransition } from "react";
import { Button } from "@/ui/button";
import { joinWithLink } from "./actions";

const GRADES = [9, 10, 11, 12];
const field = "h-11 w-full rounded-full border border-line bg-bg px-4 text-base text-ink placeholder:text-ink-3";
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// One tap to join; a student also taps a grade first. A member sees "Open" because the link has nothing left to confirm.
export function JoinForm({ token, name, kind, member, email, defaultName = "" }: { token: string; name: string; kind: "student" | "staff"; member: boolean; email: string; defaultName?: string }) {
  const [who, setWho] = useState(defaultName);
  const [grade, setGrade] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [busy, start] = useTransition();
  const needsGrade = kind === "student" && !member;
  const nameOk = clean(who).length >= 2;

  const go = () =>
    start(async () => {
      // A success redirects, so only a refusal comes back here.
      const r = await joinWithLink(token, grade, member ? null : clean(who));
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
