"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/ui/button";
import { ThreadArc } from "@/ui/wordmark";
import { useBusy } from "@/features/auth/use-busy";
import { startSchool } from "./actions";

const field = "h-10 w-full rounded-full border border-line bg-bg px-4 text-base text-ink placeholder:text-ink-3";

// Two fields and one tick. The timezone is read from the browser once it mounts; the list is the browser's own.
export function StartForm() {
  const [name, setName] = useState("");
  const [zone, setZone] = useState("");
  const [zones, setZones] = useState<string[]>([]);
  const [attest, setAttest] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const busy = useBusy(pending);

  useEffect(() => {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const all = Intl.supportedValuesOf("timeZone");
    queueMicrotask(() => {
      setZones(all.includes(here) ? all : [here, ...all]);
      setZone(here);
    });
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !zone || !attest || pending) return;
    setError("");
    start(async () => {
      try {
        const res = await startSchool(name, zone, attest);
        if (res) setError(res.error);
      } catch {
        setError(navigator.onLine ? "Couldn't start the school. Try again." : "You're offline.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <input autoFocus name="school" autoComplete="organization" placeholder="School name" aria-label="School name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={field} />
      <select name="timezone" aria-label="Timezone" value={zone} onChange={(e) => setZone(e.target.value)} className={field}>
        {zones.map((z) => (
          <option key={z} value={z}>
            {z.replaceAll("_", " ")}
          </option>
        ))}
      </select>
      <label className="flex items-start gap-3 py-1 text-base text-ink-2">
        <input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
        <span>
          A teacher or administrator here approves using Gatsby.{" "}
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
      <Button type="submit" variant="primary" size="pill" disabled={!name.trim() || !zone || !attest || pending}>
        {busy ? <ThreadArc /> : "Start school"}
      </Button>
    </form>
  );
}
