"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setPin as savePin } from "./actions";
import { PinField, pinRefused } from "./kiosk-name";

// The first time a school opens a teacher-run kiosk, the teacher picks the kiosk PIN that unlocks typed names
// and the exit. It is set here, before the screen ever faces a student.
export function KioskPinSetup() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = () => {
    if (again !== pin) return setError("The two PINs don't match.");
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
        <PinField
          pin={pin}
          setPin={(v) => (setPin(v), setError(null))}
          again={{ value: again, set: (v) => (setAgain(v), setError(null)) }}
          hint="4 to 6 digits. It unlocks exit, new codes and typed names."
          error={error}
          busy={busy}
          label="Save PIN"
          onSubmit={save}
        />
      </div>
      <Link href="/teacher" className="text-[15px] text-ink-2 underline">Back to console</Link>
    </div>
  );
}
