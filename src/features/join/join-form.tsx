"use client";

import { useState, useTransition } from "react";
import { Button } from "@/ui/button";
import { joinWithLink } from "./actions";

const GRADES = [9, 10, 11, 12];

// One tap to join; a student also taps a grade first. A member sees "Open" because the link has nothing left to confirm.
export function JoinForm({ token, name, kind, member, email }: { token: string; name: string; kind: "student" | "staff"; member: boolean; email: string }) {
  const [grade, setGrade] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const needsGrade = kind === "student" && !member;

  const go = () =>
    start(async () => {
      // A success redirects, so only a refusal comes back here.
      const r = await joinWithLink(token, grade);
      if (r && !r.ok) setError(r.error);
    });

  return (
    <div className="flex flex-col gap-4">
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
      <Button variant="ink" size="lg" pending={busy} disabled={needsGrade && grade === null} onClick={go}>
        {member ? `Open ${name}` : `Join ${name}`}
      </Button>
      {error && (
        <p role="alert" className="text-center text-[15px] text-ink-2">
          {error.startsWith("That email can't join") ? `${email} can't join ${name}. Use your school email.` : error}
        </p>
      )}
    </div>
  );
}
