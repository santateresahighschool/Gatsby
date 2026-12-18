"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/ui/dialog";
import { Button } from "@/ui/button";
import type { DoorName } from "@/db/types";
import { findNames } from "./actions";

// A refused PIN, in the teacher's words.
const PIN_REFUSED: Record<string, string> = {
  bad_pin: "Wrong PIN.",
  locked: "Too many tries. Wait five minutes.",
  no_pin: "Set a kiosk PIN first.",
};
export const pinRefused = (e: string) => PIN_REFUSED[e] ?? "That didn't go through. Try again.";

// The school's kiosk PIN, 4 to 6 digits. Checked by the database, never on the screen.
export function PinField({ pin, setPin, error, busy, label, onSubmit }: {
  pin: string; setPin: (p: string) => void; error: string | null; busy: boolean; label: string; onSubmit: () => void;
}) {
  return (
    <form className="flex flex-col gap-4 p-5" onSubmit={(e) => (e.preventDefault(), onSubmit())}>
      <input
        autoFocus
        inputMode="numeric"
        type="password"
        maxLength={6}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        placeholder="PIN"
        className="num h-12 rounded-control border border-line px-3 text-center text-[20px] tracking-[0.5em] outline-none focus:border-accent"
      />
      {error && <p role="status" className="text-[15px] text-bad">{error}</p>}
      <Button type="submit" size="md" variant="primary" disabled={pin.length < 4} pending={busy}>
        {label}
      </Button>
    </form>
  );
}

// "Type your name" on a teacher-run kiosk. A teacher unlocks it with the kiosk PIN for one check-in, then names
// come back only as they are typed, so the roster never sits on a screen anyone can walk up to.
export function NameDialog({ open, onClose, shiftId, live, onPick }: {
  open: boolean; onClose: () => void; shiftId: string; live: boolean; onPick: (p: DoorName, pin: string) => void;
}) {
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<DoorName[]>([]);

  const close = () => {
    setPin("");
    setUnlocked(false);
    setError(null);
    setQuery("");
    setMatches([]);
    onClose();
  };

  const unlock = () => {
    if (!live) return setUnlocked(true);
    setBusy(true);
    findNames(shiftId, pin, "").then((r) => {
      setBusy(false);
      if (r.ok) return setUnlocked(true);
      setError(pinRefused(r.error));
      setPin("");
    }, () => (setBusy(false), setError(pinRefused("failed"))));
  };

  useEffect(() => {
    if (!unlocked || !live) return;
    const q = query.trim();
    let stale = false;
    const id = setTimeout(() => {
      if (q.length < 2) return setMatches([]);
      findNames(shiftId, pin, q).then((r) => stale || setMatches(r.ok ? r.names : []), () => stale || setMatches([]));
    }, 200);
    return () => {
      stale = true;
      clearTimeout(id);
    };
  }, [unlocked, live, shiftId, pin, query]);

  if (!unlocked) {
    return (
      <Dialog open={open} onOpenChange={(v) => !v && close()} title="Teacher PIN" top="24vh" className="w-[min(320px,calc(100vw-32px))]">
        <PinField pin={pin} setPin={setPin} error={error} busy={busy} label="Unlock" onSubmit={unlock} />
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()} title="Type your name" top="20vh">
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Your name"
        className="h-14 w-full rounded-t-sheet border-b border-line bg-transparent px-5 text-[18px] outline-none placeholder:text-ink-3"
      />
      <div className="p-2">
        {matches.map((p) => (
          <button
            key={p.person_id}
            onClick={() => {
              onPick(p, pin);
              close();
            }}
            className="flex h-12 w-full items-center rounded-menu px-3 text-left text-[16px] hover:bg-panel"
          >
            {p.display_name}
          </button>
        ))}
        {query.trim().length >= 2 && matches.length === 0 && <p className="px-3 py-3 text-ink-3">No match. Ask a teacher.</p>}
      </div>
    </Dialog>
  );
}
