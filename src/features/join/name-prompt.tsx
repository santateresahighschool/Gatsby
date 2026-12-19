"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { saveMyName } from "./actions";
import { failedCall } from "./errors";

const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// Asked once on the next open by a student whose name is still their email. Closing it only hides it until the next open.
export function NamePrompt({ suggestion = "" }: { suggestion?: string }) {
  const [open, setOpen] = useState(true);
  const [who, setWho] = useState(suggestion);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const ok = clean(who).length >= 2;
  const save = () =>
    start(async () => {
      setError("");
      try {
        const r = await saveMyName(clean(who));
        if (!r.ok) return setError(r.error);
        setOpen(false);
        router.refresh();
      } catch {
        setError(failedCall(navigator.onLine, "Save"));
      }
    });
  return (
    <Dialog open={open} onOpenChange={setOpen} title="What should we call you?" sheet close>
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) save();
        }}
      >
        <p className="text-[17px]">What should we call you?</p>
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
