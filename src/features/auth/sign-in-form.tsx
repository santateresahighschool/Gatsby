"use client";

import { useState } from "react";
import { CodeForm } from "./code-form";
import { EmailForm } from "./email-form";
import { GoogleButton } from "./google-button";
import { GoogleRedirect } from "./google-redirect";
import { cleanNext, looksLikeEmail } from "./email";
import { usePick } from "./pick";

// Email step, then code step, on the same route. The step lives in the URL so a reload or a trip to Mail keeps its place.
export function SignInForm({ initialEmail, initialStep, next }: { initialEmail: string; initialStep: "email" | "code"; next: string }) {
  const [step, setStep] = useState(initialStep === "code" && looksLikeEmail(initialEmail) ? "code" : "email");
  const [email, setEmail] = useState(initialEmail);
  const { shiftId } = usePick();
  const destination = shiftId ? `/shifts?shift=${shiftId}` : next;

  const url = (params: Record<string, string>) => {
    const q = new URLSearchParams(params);
    const n = cleanNext(destination);
    if (n) q.set("next", n);
    const s = q.toString();
    return s ? `/?${s}` : "/";
  };

  if (step === "code") {
    return (
      <CodeForm
        email={email}
        next={destination}
        onBack={() => {
          setStep("email");
          history.replaceState(null, "", url({}));
        }}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <EmailForm
        initial={email}
        onSent={(sent) => {
          setEmail(sent);
          setStep("code");
          history.replaceState(null, "", url({ step: "code", email: sent }));
        }}
      />
      <GoogleButton fallback={<GoogleRedirect next={destination} />} />
    </div>
  );
}
