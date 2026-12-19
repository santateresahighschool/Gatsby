"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/ui/button";
import { useTurnstile } from "@/ui/turnstile";
import { ThreadArc } from "@/ui/wordmark";
import { sendCode, verifyCode } from "./actions";
import { cleanCode } from "./email";
import { throttledWords } from "./throttle-words";
import { useBusy } from "./use-busy";

const COOLDOWN = 60;
const SEND_FAILED = "Email isn't sending right now. Try again in a minute.";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function CodeForm({ email, next, onBack }: { email: string; next: string; onBack: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [misses, setMisses] = useState(0);
  const [locked, setLocked] = useState(0);
  const [wait, setWait] = useState(COOLDOWN);
  const [resends, setResends] = useState(0);
  const [slow, setSlow] = useState(false);
  const [sent, setSent] = useState(false);
  const [failedNet, setFailedNet] = useState(false);
  const [pending, start] = useTransition();
  const busy = useBusy(pending);
  const input = useRef<HTMLInputElement>(null);
  const check = useTurnstile();

  useEffect(() => {
    input.current?.focus();
  }, [shake]);

  useEffect(() => {
    const tick = setInterval(() => {
      setWait((n) => Math.max(0, n - 1));
      setLocked((n) => Math.max(0, n - 1));
    }, 1000);
    const hint = setTimeout(() => setSlow(true), 30_000);
    return () => {
      clearInterval(tick);
      clearTimeout(hint);
    };
  }, []);

  // "New code sent" shows for a few seconds, so a tap on Resend is never silent.
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(false), 5000);
    return () => clearTimeout(t);
  }, [sent]);

  function verify(token: string) {
    setFailedNet(false);
    start(async () => {
      try {
        const res = await verifyCode(email, token, next);
        // A right code redirects and never returns here.
        setCode("");
        setShake((n) => n + 1);
        if (res.reason === "failed") {
          setError("Couldn't check that code. Try again.");
        } else if (res.reason === "throttled") {
          setError("Too many tries right now.");
          setLocked(60);
        } else {
          // Supabase answers a wrong code and an expired one the same way, so the line names both.
          setError("That code didn't match, or it expired.");
          const n = misses + 1;
          setMisses(n);
          if (n >= 5) {
            setLocked(60);
            setMisses(0);
          }
        }
      } catch {
        setFailedNet(true);
        setError(navigator.onLine ? "Couldn't check that code. Try again." : "You're offline.");
      }
    });
  }

  function change(raw: string) {
    const digits = cleanCode(raw);
    setCode(digits);
    setError("");
    if (digits.length === 6 && !pending) verify(digits);
  }

  function resend() {
    if (!check.ready) return;
    setResends((n) => n + 1);
    setWait(COOLDOWN);
    setError("");
    setSent(false);
    setCode("");
    start(async () => {
      try {
        const res = await sendCode(email, check.token);
        check.reset();
        if (res.ok) setSent(true);
        else setError(res.reason === "throttled" ? throttledWords(res.retryAt) : res.reason === "challenge" ? "Couldn't confirm you're a person. Reload the page and try again." : SEND_FAILED);
      } catch {
        check.reset();
        setError(navigator.onLine ? SEND_FAILED : "You're offline.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 text-[17px] text-ink-2">
        <p>
          Code sent to{" "}
          <span className="max-w-full font-medium break-words text-ink">
            {/* Line breaks fall after the @ and the dots, never inside a word. */}
            {email.replace(/([@.])/g, "$1\n").split("\n").map((part, i) => (
              <span key={i}>
                {i > 0 && <wbr />}
                {part}
              </span>
            ))}
          </span>
        </p>
        <p>Open your school email, copy the 6-digit code, and come back here.</p>
      </div>
      <div className="flex flex-col gap-2">
        <input
          ref={input}
          key={shake}
          id="signin-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={40}
          aria-label="Six digit code"
          aria-invalid={!!error}
          placeholder="000000"
          value={code}
          disabled={locked > 0}
          onChange={(e) => change(e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            change(e.clipboardData.getData("text"));
          }}
          className={`num h-11 w-full rounded-full border border-line bg-bg pl-[0.4em] text-center text-[20px] tracking-[0.4em] text-ink placeholder:text-ink-3 disabled:opacity-40 ${shake ? "code-shake" : ""}`}
        />
        {error && (
          <p role="alert" className="text-base text-bad">
            {error}
            {locked > 0 && ` Try again in ${mmss(locked)}.`}
          </p>
        )}
        {busy && (
          <div className="flex justify-center text-accent">
            <ThreadArc />
          </div>
        )}
      </div>
      {failedNet && code.length === 6 && (
        <Button type="button" variant="primary" size="pill" onClick={() => verify(code)} disabled={pending}>
          Verify
        </Button>
      )}
      <div className="flex flex-col text-base text-ink-2">
        {resends < 3 && (
          <button type="button" onClick={resend} disabled={wait > 0 || pending || !check.ready} className="min-h-11 self-start text-left disabled:text-ink-3">
            {wait > 0 ? `Resend in ${mmss(wait)}` : locked > 0 ? "Send a new code" : "Resend code"}
          </button>
        )}
        {sent && (
          <p role="status" className="py-2">
            New code sent
          </p>
        )}
        <button type="button" onClick={onBack} className="min-h-11 self-start text-left underline decoration-line underline-offset-4">
          Wrong email?
        </button>
        {check.widget}
        {(slow || resends >= 3) && <p className="py-2">Nothing yet? Check Spam. School email sometimes blocks new senders, so you can also tap Wrong email and choose Continue with Google instead, or try again in a minute.</p>}
      </div>
    </div>
  );
}
