"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/ui/button";
import { useTurnstile } from "@/ui/turnstile";
import { ThreadArc } from "@/ui/wordmark";
import { useBusy } from "@/features/auth/use-busy";
import { isValidSlug, slugAlternatives, suggestSlug } from "@/lib/school-address";
import { checkSlug, startSchool } from "./actions";
import { TimezoneField, field } from "./timezone-field";

const label = "px-4 text-[13px] text-ink-2";

// The school's name, its address as a line with Edit, a time zone and one tick that names the school and its email domain.
export function StartForm({ domain, placeholder, from }: { domain: string; placeholder: string; from?: string }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [editing, setEditing] = useState(false);
  const [slugState, setSlugState] = useState("");
  const [alt, setAlt] = useState<{ for: string; slug: string } | null>(null);
  const [picked, setPicked] = useState("");
  const [attest, setAttest] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const busy = useBusy(pending);
  const check = useTurnstile("-mt-4 has-[iframe]:mt-0");

  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  const slugOk = isValidSlug(slug) && slugState !== "taken";
  // The address is a line until it is wrong or the adviser wants to change it; with no subdomains it is just a field.
  const showField = editing || !root || slugState === "taken" || slugState === "bad";

  // The address follows the name until it is edited by hand, and a pause in typing asks the database if it is free.
  useEffect(() => {
    if (!slug || !isValidSlug(slug)) return void queueMicrotask(() => setSlugState(slug ? "bad" : ""));
    const t = setTimeout(() => checkSlug(slug).then(setSlugState, () => setSlugState("")), 350);
    return () => clearTimeout(t);
  }, [slug]);

  // A taken address comes with the first free alternative, so the adviser taps it instead of inventing one.
  useEffect(() => {
    if (slugState !== "taken") return;
    let live = true;
    void (async () => {
      for (const next of slugAlternatives(slug, name)) {
        // A failed check only means no offer for this guess; the taken message above still stands.
        const state = await checkSlug(next).catch(() => "");
        if (!live) return;
        if (state === "free") return setAlt({ for: slug, slug: next });
      }
    })();
    return () => {
      live = false;
    };
    // The name only seeds the guesses; a keystroke there must not re-ask.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, slugState]);
  const offer = slugState === "taken" && alt?.for === slug ? alt.slug : "";

  function gap(id: string, text: string) {
    setError(text);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    // A tap with gaps says which gap, then puts the cursor there, instead of a greyed button that explains nothing.
    if (!name.trim()) return gap("start-school", "Add your school's name");
    if (!picked) return gap("start-timezone", "Pick your time zone");
    if (!slugOk) {
      setEditing(true);
      return gap("start-address", "Fix your school's web address");
    }
    if (!attest) return gap("start-attest", "Tick the box to continue");
    if (!check.ready) return setError("One moment, then tap again.");
    setError("");
    start(async () => {
      try {
        const res = await startSchool(name, picked, attest, slug, check.token, from);
        if (res?.slug) setSlugState("taken");
        else if (res) setError(res.error);
        check.reset();
      } catch {
        check.reset();
        setError(navigator.onLine ? "Couldn't start the school. Try again." : "You're offline.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="start-school" className={label}>
          School name
        </label>
        <input id="start-school" autoFocus name="school" autoComplete="organization" maxLength={80} placeholder={placeholder} value={name} onChange={(e) => { setName(e.target.value); setError(""); if (!slugTouched) setSlug(e.target.value.trim() ? suggestSlug(e.target.value) : ""); }} className={field} />
      </div>
      <div className="flex min-h-9 flex-col gap-1">
        {showField ? (
          <>
            <label htmlFor="start-address" className={label}>
              Your school&apos;s web address
            </label>
            <div className="relative">
              <input id="start-address" autoFocus={editing} onFocus={() => setEditing(true)} name="slug" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} value={slug} onChange={(e) => { setError(""); setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} className={`${field} ${root ? "pr-32" : ""}`} />
              {root && <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-base text-ink-3">.{root}</span>}
            </div>
            {(slugState === "taken" || slugState === "bad") && (
              <p role="alert" className="px-4 text-base text-bad">
                {slugState === "taken" ? "That address is taken." : "Use 2 to 20 letters, numbers or single hyphens."}
                {slugState === "taken" && offer && (
                  <>
                    {" "}
                    <button type="button" onClick={() => (setSlugTouched(true), setSlug(offer))} className="text-ink underline underline-offset-2">
                      Use {offer}
                    </button>
                  </>
                )}
              </p>
            )}
          </>
        ) : (
          slug && (
            <p className="flex items-center justify-between gap-3 pr-2 pl-4 text-base text-ink-2">
              <span className="min-w-0 truncate" data-testid="address-line">
                Your school&apos;s web address: <span className="text-ink">{slug}</span>.{root}
              </span>
              <button type="button" aria-label="Edit school address" onClick={() => setEditing(true)} className="hit -my-2 shrink-0 px-2 py-2 text-[15px] text-ink-2 underline underline-offset-2">
                Edit
              </button>
            </p>
          )
        )}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="start-timezone" className={label}>
          Time zone
        </label>
        <TimezoneField id="start-timezone" value={picked} onChange={(z) => { setPicked(z); setError(""); }} />
      </div>
      <label className="flex items-start gap-3 py-1 text-base text-ink-2">
        <input id="start-attest" type="checkbox" checked={attest} onChange={(e) => { setAttest(e.target.checked); setError(""); }} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
        <span>
          I&apos;m a teacher or administrator at <span className="text-ink">{name.trim() || "this school"}</span>, and I approve using Gatsby for <span className="text-ink">@{domain}</span> addresses.{" "}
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
      {check.widget}
      <Button type="submit" variant="primary" size="pill" disabled={pending}>
        {busy ? <ThreadArc /> : "Start your school"}
      </Button>
    </form>
  );
}
