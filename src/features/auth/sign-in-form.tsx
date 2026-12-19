"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CodeForm } from "./code-form";
import { EmailForm } from "./email-form";
import { GoogleButton } from "./google-button";
import { GoogleRedirect } from "./google-redirect";
import { cleanNext, inAppBrowser, looksLikeEmail, signInHeading } from "./email";
import { NOTICE, scanFailure } from "./google-error";
import { isStandalone } from "@/lib/device";

const noop = () => () => {};

// Email step, then code step, on the same route. The step lives in the URL so a reload or a trip to Mail keeps its place.
export function SignInForm({
  initialEmail,
  initialStep,
  initialNotice,
  next,
  domains,
  shapes,
  embedded = false,
}: {
  embedded?: boolean;
  domains: string[];
  shapes: Record<string, string>;
  initialEmail: string;
  initialStep: "email" | "code";
  initialNotice: keyof typeof NOTICE | null;
  next: string;
}) {
  const [notice, setNotice] = useState(initialNotice);
  const [step, setStep] = useState(initialStep === "code" && looksLikeEmail(initialEmail) ? "code" : "email");
  const [email, setEmail] = useState(initialEmail);
  const destination = next;
  const { title, sub } = signInHeading(next);
  // The CSS below hides Google on first paint in the installed app; this keeps its script from loading there at all.
  const standalone = useSyncExternalStore(noop, isStandalone, () => false);
  // Google refuses an app's built-in browser, so there the button is replaced by a line that says what to do instead (#3).
  const inApp = useSyncExternalStore(noop, () => inAppBrowser(navigator.userAgent), () => null);

  const url = (params: Record<string, string>) => {
    const q = new URLSearchParams(params);
    const n = cleanNext(destination);
    if (n) q.set("next", n);
    const s = q.toString();
    return s ? `/sign-in?${s}` : "/sign-in";
  };

  if (step === "code") {
    return (
      <>
        {embedded ? <h2 className="display pb-2 text-[28px] leading-9">Check your email</h2> : <h1 className="display pb-2 text-[28px] leading-9">Check your email</h1>}
        <CodeForm
          email={email}
          next={destination}
          onBack={() => {
            setStep("email");
            history.replaceState(null, "", url({}));
          }}
        />
      </>
    );
  }
  const failedScan = embedded ? null : scanFailure(notice);
  if (failedScan) {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="display text-[28px] leading-9">{failedScan.title}</h1>
        <p className="text-base text-ink-2">{failedScan.body}</p>
        <Link href="/sign-in" className="hit w-fit text-[15px] text-ink-2 underline underline-offset-2">
          Sign in instead
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {!embedded && (
        <div className="flex flex-col gap-2 pb-4">
          <h1 className="display text-[28px] leading-9">{title}</h1>
          <p className="text-base text-ink-2">{sub}</p>
        </div>
      )}
      {notice && (
        <p role="status" className="text-base text-ink-2">
          {NOTICE[notice]}
        </p>
      )}
      {/* In a Home Screen app the Google round trip can finish in a Safari sheet that does not share the app's cookies, so the app signs in by email code only (ADR 0069). */}
      {inApp ? (
        <p className="pb-1 text-base text-ink-2">{inApp}&apos;s browser can&apos;t use Google. Get a code by email, or open this page in Safari.</p>
      ) : (
        <div className="flex flex-col gap-3 [@media(display-mode:standalone)]:hidden">
          {!standalone && (
            <GoogleButton
              fallback={<GoogleRedirect next={destination} />}
              next={destination}
              onMiss={() => {
                setNotice("failed");
                document.getElementById("signin-email")?.focus();
              }}
            />
          )}
          <div className="flex items-center gap-3 py-1 text-[13px] text-ink-3">
            <span aria-hidden className="h-px flex-1 bg-line" />
            or
            <span aria-hidden className="h-px flex-1 bg-line" />
          </div>
        </div>
      )}
      <EmailForm
        initial={email}
        autoFocus={notice === "blocked" || notice === "failed"}
        domains={domains}
        shapes={shapes}
        onSent={(sent) => {
          setEmail(sent);
          setStep("code");
          history.replaceState(null, "", url({ step: "code", email: sent }));
        }}
      />
    </div>
  );
}
