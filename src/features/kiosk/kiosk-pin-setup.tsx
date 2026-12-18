"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setPin as savePin } from "./actions";
import { PinField, pinRefused } from "./kiosk-name";

// The first time a school opens a teacher-run kiosk, the teacher picks the kiosk PIN that unlocks typed names
// and the exit. It is set here, before the screen ever faces a student.
export function KioskPinSetup() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = () => {
    setBusy(true);
    savePin(pin).then((r) => {
      setBusy(false);
      if (r.ok) return router.refresh();
      setError(r.error === "bad_pin" ? "Use 4 to 6 digits." : pinRefused(r.error));
    }, () => (setBusy(false), setError(pinRefused("failed"))));
  };
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <h1 className="display text-[22px] font-semibold">Pick a kiosk PIN</h1>
      <div className="w-[min(320px,100%)]">
        <PinField pin={pin} setPin={setPin} error={error} busy={busy} label="Save PIN" onSubmit={save} />
      </div>
    </div>
  );
}
