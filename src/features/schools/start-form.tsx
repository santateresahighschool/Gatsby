"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/ui/button";
import { ThreadArc } from "@/ui/wordmark";
import { useBusy } from "@/features/auth/use-busy";
import { startSchool } from "./actions";
import { TimezoneField, field } from "./timezone-field";

const label = "px-4 text-[13px] text-ink-2";

// Two labeled fields and one tick that names the school and its email domain.
export function StartForm({ domain }: { domain: string }) {
  const [name, setName] = useState("");
  const [picked, setPicked] = useState("");
  const [attest, setAttest] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const busy = useBusy(pending);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !picked || !attest || pending) return;
    setError("");
    start(async () => {
      try {
        const res = await startSchool(name, picked, attest);
        if (res) setError(res.error);
      } catch {
        setError(navigator.onLine ? "Couldn't start the school. Try again." : "You're offline.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="start-school" className={label}>
          School name
        </label>
        <input id="start-school" autoFocus name="school" autoComplete="organization" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="start-timezone" className={label}>
          Time zone
        </label>
        <TimezoneField id="start-timezone" value={picked} onChange={setPicked} />
      </div>
      <label className="flex items-start gap-3 py-1 text-base text-ink-2">
        <input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
        <span>
          A teacher or administrator at <span className="text-ink">{name.trim() || "this school"}</span> approves using Gatsby for people with <span className="text-ink">@{domain}</span> addresses.{" "}
          <Link href="/terms" target="_blank" className="underline underline-offset-2">
            Terms
          </Link>
        </span>
      </label>
      {error && (
        <p role="alert" className="text-base text-bad">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" size="pill" disabled={!name.trim() || !picked || !attest || pending}>
        {busy ? <ThreadArc /> : "Start your school"}
      </Button>
    </form>
  );
}
