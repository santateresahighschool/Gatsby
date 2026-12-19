"use client";

import { useState, useTransition } from "react";
import { write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { connectCanvas, disconnectCanvas } from "@/features/canvas/actions";

const STEPS = [
  "In Canvas, click Account, then Settings.",
  "Scroll to Approved Integrations and click + New Access Token.",
  "Type Gatsby as the purpose, and leave Expires blank or set it to the end of the school year.",
  "Click Generate Token and copy it now, because Canvas shows it only once.",
  "Open your course in Canvas and copy its address from the browser bar.",
];

const input = "h-11 w-full rounded-control border border-line bg-bg px-3 text-[16px] text-ink outline-none placeholder:text-ink-3 focus:border-accent aria-[invalid=true]:border-bad md:h-9 md:text-[13px]";
const label = "text-[13px] text-ink-2";

// Walks an admin through making a Canvas access token, then connects the course (ADR 0056). The token goes to the
// server once and never comes back. Connecting is a direct call, not write(), because write() may queue a retry offline
// and a token must not sit in a queue; the panel shows its own errors under the fields.
export function CanvasPanel({ courseName, onClose, onChange }: { courseName: string | null; onClose: () => void; onChange: (courseName: string | null) => void }) {
  const [address, setAddress] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState<{ text: string; field?: "token" | "address" } | null>(null);
  const [again, setAgain] = useState(false);
  const [pending, start] = useTransition();

  function connect(e: React.FormEvent) {
    e.preventDefault();
    if (pending || !address.trim() || !token.trim()) return;
    setError(null);
    start(async () => {
      try {
        const r = await connectCanvas(address, token);
        if (!r.ok) return setError({ text: r.error, field: r.field });
        setToken("");
        setAddress("");
        setAgain(false);
        onChange(r.courseName);
      } catch {
        setError({ text: navigator.onLine ? "Could not connect. Try again." : "You're offline. Connect when you're back online." });
      }
    });
  }

  function disconnect() {
    const old = courseName;
    void write({
      label: "Disconnected Canvas",
      key: "school:canvas",
      fail: "Could not disconnect Canvas",
      apply: () => onChange(null),
      revert: () => onChange(old),
      commit: () => disconnectCanvas(),
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Connect Canvas" sheet>
      <div className="flex flex-col gap-5 p-6 max-[899px]:p-5">
        <h2 className="display text-[20px] leading-7">{courseName && !again ? "Canvas is connected" : "Connect Canvas"}</h2>
        {courseName && !again ? (
          <>
            <p className="text-[15px] text-ink-2">
              Gatsby is connected to <span className="font-medium text-ink">{courseName}</span>. Nothing is written to Canvas until you turn on sync.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={disconnect} className="max-[899px]:h-11">
                Disconnect
              </Button>
              <Button variant="outline" onClick={() => setAgain(true)} className="max-[899px]:h-11">
                Reconnect
              </Button>
              <Button variant="ink" onClick={onClose} className="max-[899px]:h-11">
                Done
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-[15px] text-ink-2">Gatsby keeps hours in one Canvas course, in assignments it creates and writes only itself. Nothing is written until you turn on sync.</p>
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-[15px] marker:text-ink-3">
              {STEPS.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <form onSubmit={connect} className="flex flex-col gap-3" noValidate>
              <div className="flex flex-col gap-1">
                <label htmlFor="canvas-token" className={label}>
                  Access token
                </label>
                <input id="canvas-token" type="password" autoComplete="off" spellCheck={false} autoCapitalize="off" value={token} onChange={(e) => setToken(e.target.value)} aria-invalid={error?.field === "token"} aria-describedby={error ? "canvas-error" : undefined} className={input} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="canvas-address" className={label}>
                  Course address
                </label>
                <input id="canvas-address" type="url" inputMode="url" autoComplete="off" spellCheck={false} autoCapitalize="off" placeholder="https://school.instructure.com/courses/1" value={address} onChange={(e) => setAddress(e.target.value)} aria-invalid={error?.field === "address"} aria-describedby={error ? "canvas-error" : undefined} className={input} />
              </div>
              {error && (
                <p id="canvas-error" role="alert" className="text-[15px] text-bad md:text-[13px]">
                  {error.text}
                </p>
              )}
              <Button type="submit" variant="ink" size="sheet" pending={pending} disabled={!address.trim() || !token.trim()} className="md:self-end">
                Connect
              </Button>
            </form>
          </>
        )}
      </div>
    </Dialog>
  );
}

