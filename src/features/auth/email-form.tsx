"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/ui/button";
import { useTurnstile } from "@/ui/turnstile";
import { ThreadArc } from "@/ui/wordmark";
import { sendCode } from "./actions";
import { looksLikeEmail, normalizeEmail, offShape, suggestEmail } from "./email";
import { throttledWords } from "./throttle-words";
import { useBusy } from "./use-busy";

const LAST = "gatsby:last-email";

function words(reason: string, retryAt?: string): string {
  switch (reason) {
    case "domain_not_allowed":
      return "That's a personal address your school hasn't added. Use your school email.";
    case "challenge":
      return "Couldn't confirm you're a person. Reload the page and try again.";
    case "disabled":
      return "This account is turned off. Ask your adviser.";
    case "throttled":
      return throttledWords(retryAt);
    default:
      return "Email isn't sending right now. Try again in a minute.";
  }
}

export function EmailForm({
  initial,
  autoFocus,
  onSent,
  domains,
  shapes,
}: {
  initial: string;
  domains: string[];
  shapes: Record<string, string>;
  autoFocus?: boolean;
  onSent: (email: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const [remembered, setRemembered] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const busy = useBusy(pending);
  const input = useRef<HTMLInputElement>(null);
  const check = useTurnstile("-mt-3 has-[iframe]:mt-0");

  // A returning visitor's last address, read after hydration so server and client markup match.
  useEffect(() => {
    if (initial) return;
    try {
      // Arriving from a sign-out means someone else may use this device next: forget the address instead of offering it.
      if (new URLSearchParams(location.search).has("switch")) {
        localStorage.removeItem(LAST);
        return;
      }
      const last = localStorage.getItem(LAST);
      if (last) {
        queueMicrotask(() => {
          setValue(last);
          setRemembered(true);
        });
      }
    } catch {}
  }, [initial]);

  const email = normalizeEmail(value);
  const valid = looksLikeEmail(email);
  const suggestion = suggestEmail(value, domains);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || pending || !check.ready) return;
    setError("");
    start(async () => {
      try {
        const res = await sendCode(email, check.token);
        if (res.ok) {
          try {
            localStorage.setItem(LAST, email);
          } catch {}
          onSent(email);
        } else if (res.reason === "invalid") {
          setError("Use your school email.");
        } else {
          setError(words(res.reason, res.retryAt));
        }
        if (!res.ok) check.reset();
      } catch {
        check.reset();
        setError(navigator.onLine ? words("send_failed") : "You're offline.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-2">
        <label className="-my-0.5 block py-0.5">
          <input
            ref={input}
            autoFocus={autoFocus}
            id="signin-email"
            type="email"
            name="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="School email"
            aria-label="School email"
            aria-invalid={!!error}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError("");
              setRemembered(false);
            }}
            className="h-11 w-full rounded-full border border-line bg-bg px-4 text-base text-ink placeholder:text-ink-3"
          />
        </label>
        {error ? (
          <p role="alert" className="text-base text-bad">
            {error}
          </p>
        ) : suggestion ? (
          <button
            type="button"
            onClick={() => {
              setValue(suggestion);
              input.current?.focus();
            }}
            className="min-h-11 text-left text-base text-ink-2"
          >
            Did you mean{" "}
            <span className="font-medium text-ink">{suggestion}</span>?
          </button>
        ) : valid && offShape(email, shapes) ? (
          <p className="text-base text-ink-2">Student emails at this school look different from this one. Check for a typo.</p>
        ) : remembered ? (
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem(LAST);
              } catch {}
              setValue("");
              setRemembered(false);
              input.current?.focus();
            }}
            className="min-h-11 self-start text-left text-base text-ink-2"
          >
            Use a different email
          </button>
        ) : null}
      </div>
      {check.widget}
      <Button
        type="submit"
        variant="primary"
        size="pill"
        disabled={!valid || pending || !check.ready}
      >
        {busy ? <ThreadArc /> : "Email me a code"}
      </Button>
    </form>
  );
}
