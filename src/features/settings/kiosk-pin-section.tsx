"use client";

import { useState } from "react";
import { toast } from "@/lib/write";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { changePin, resetPin } from "@/features/kiosk/actions";
import { useFlag } from "./use-flags";

type Mode = "change" | "reset";

const WORDS: Record<string, string> = {
  wrong_pin: "That is not the current PIN.",
  bad_pin: "Use 4 to 6 digits.",
};
const input = "num h-12 w-full rounded-control border border-line bg-bg px-3 text-center text-[20px] tracking-[0.5em] outline-none focus:border-accent";
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);

function PinInput({ value, onChange, label, autoFocus }: { value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean }) {
  return (
    <input
      autoFocus={autoFocus}
      inputMode="numeric"
      type="password"
      autoComplete="off"
      maxLength={6}
      value={value}
      aria-label={label}
      placeholder={label}
      onChange={(e) => onChange(digits(e.target.value))}
      className={input}
    />
  );
}

// Change PIN needs the old one. Reset PIN needs nothing but a confirm, for an adviser who forgot it: any adviser of
// the school can already set the first PIN, and both end every unlocked kiosk.
function PinDialog({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const [confirmed, setConfirmed] = useState(mode === "change");
  const [old, setOld] = useState("");
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = pin.length >= 4 && again.length > 0 && (mode === "reset" || old.length >= 4);

  const save = () => {
    if (pin !== again) return setError("The two PINs don't match.");
    setBusy(true);
    (mode === "change" ? changePin(old, pin) : resetPin(pin)).then(
      (r) => {
        setBusy(false);
        if (!r.ok) return setError(WORDS[r.error] ?? "That didn't go through. Try again.");
        toast(mode === "change" ? "PIN changed" : "PIN reset");
        onClose();
      },
      () => (setBusy(false), setError("That didn't go through. Try again.")),
    );
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()} title={mode === "change" ? "Change kiosk PIN" : "Reset kiosk PIN"} className="w-[min(360px,92vw)]">
      {confirmed ? (
        <form className="flex flex-col gap-3 p-5" onSubmit={(e) => (e.preventDefault(), save())}>
          {mode === "change" && <PinInput autoFocus value={old} onChange={setOld} label="Current PIN" />}
          <PinInput autoFocus={mode === "reset"} value={pin} onChange={setPin} label="New PIN" />
          <PinInput value={again} onChange={setAgain} label="New PIN again" />
          {error && <p role="status" className="text-[15px] text-bad">{error}</p>}
          <Button type="submit" size="md" variant="primary" disabled={!ready} pending={busy}>
            {mode === "change" ? "Change PIN" : "Reset PIN"}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-3 p-5">
          <p className="text-[15px]">Every kiosk locks until someone types the new PIN.</p>
          <Button size="md" variant="primary" onClick={() => setConfirmed(true)}>Reset PIN</Button>
          <Button size="md" onClick={onClose}>Cancel</Button>
        </div>
      )}
    </Dialog>
  );
}

const row = "flex min-h-11 items-center justify-between gap-3 px-2 text-[15px] min-[900px]:min-h-9 min-[900px]:text-[13px]";

// Settings, Kiosk PIN: shown once a PIN exists, and only while the kiosk is on.
export function KioskPinSection() {
  const on = useFlag("kiosk");
  const [mode, setMode] = useState<Mode | null>(null);
  if (!on) return null;
  return (
    <section className="mb-8">
      <h2 className="mb-1 px-2 text-[13px] text-ink-3 min-[900px]:text-[12px]">Kiosk PIN</h2>
      <div className="divide-y divide-line">
        <div className={row}>
          <span>Change PIN</span>
          <Button onClick={() => setMode("change")}>Change</Button>
        </div>
        <div className={row}>
          <span>Reset PIN</span>
          <Button onClick={() => setMode("reset")}>Reset</Button>
        </div>
      </div>
      {mode && <PinDialog key={mode} mode={mode} onClose={() => setMode(null)} />}
    </section>
  );
}
