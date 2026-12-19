"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { canvasAccess, connectCanvas, disconnectCanvas } from "@/features/canvas/actions";
import type { CanvasAccess } from "@/db/school-canvas";
import { CanvasConnected } from "./canvas-connected";
import { ClipVideo } from "./clip-corner";
import { clipFor } from "./clips";
import { settingsHref, studentCount, TOKENS_OFF_MAIL, WHY_TOKEN_HREF } from "@/features/canvas/links";

const STEPS = [
  "Click + New Access Token under Approved Integrations.",
  "Type Gatsby as the purpose, and leave Expires blank or set it to the end of the school year.",
  "Click Generate Token and copy it now, because Canvas shows it only once.",
];
const NOTHING_WRITTEN = "Gatsby will not write anything to Canvas until you confirm a grade preview.";
const link = "text-accent underline underline-offset-2";
const tap = "inline-flex min-h-11 items-center md:min-h-0";
const openBtn = "inline-flex h-11 items-center self-start rounded-control border border-line bg-bg px-4 text-[15px] text-ink hover:bg-panel md:h-9 md:text-[13px]";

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
  const [students, setStudents] = useState<number | null>(null);
  // Who holds the connection decides what this panel shows (ADR 0079); null until the server answers.
  const [access, setAccess] = useState<CanvasAccess | null>(null);
  const refresh = useCallback(() => void canvasAccess().then((a) => setAccess(a ?? { connected: false })).catch(() => setAccess({ connected: false })), []);
  useEffect(refresh, [refresh]);
  const settings = settingsHref(address);
  const [pending, start] = useTransition();

  const shown = access?.connected ? access : null;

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
        setStudents(r.students);
        onChange(r.courseName);
        refresh();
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
      apply: () => (onChange(null), setAccess({ connected: false })),
      revert: () => (onChange(old), refresh()),
      commit: () => disconnectCanvas(),
    });
  }

  const clip = clipFor("canvas");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Connect Canvas" sheet>
      <div className="flex flex-col gap-5 p-6 max-[899px]:p-5">
        <h2 className="display text-[20px] leading-7">{shown && !again ? "Canvas is connected" : "Connect Canvas"}</h2>
        {access === null ? (
          <p className="text-[15px] text-ink-3">Checking your Canvas connection.</p>
        ) : shown && !again ? (
          <CanvasConnected access={shown} students={studentCount(students)} onAgain={() => setAgain(true)} onDisconnect={disconnect} onClose={onClose} onChanged={refresh} />
        ) : (
          <>
            {/* A modal hides the corner player behind its overlay, so the Canvas clip plays here once it is recorded. */}
            {clip && <ClipVideo clip={clip} className="max-w-[360px]" />}
            <form onSubmit={connect} className="flex flex-col gap-5" noValidate>
              <div className="flex flex-col gap-1">
                <label htmlFor="canvas-address" className={label}>
                  Your Canvas course address
                </label>
                <input id="canvas-address" type="url" inputMode="url" autoComplete="off" spellCheck={false} autoCapitalize="off" autoFocus placeholder="https://school.instructure.com/courses/1" value={address} onChange={(e) => setAddress(e.target.value)} aria-invalid={error?.field === "address"} aria-describedby={error?.field === "address" ? "canvas-error" : undefined} className={input} />
              </div>
              <ol className="flex list-decimal flex-col gap-3 pl-5 text-[15px] marker:text-ink-3">
                <li className="pl-1">
                  {settings ? (
                    <div className="flex flex-col gap-2">
                      Open your Canvas settings, then scroll to Approved Integrations.
                      <a href={settings} target="_blank" rel="noopener noreferrer" className={openBtn}>
                        Open Canvas settings
                      </a>
                    </div>
                  ) : (
                    "Paste your course address above and a button to your Canvas settings appears here."
                  )}
                </li>
                {STEPS.map((s) => (
                  <li key={s} className="pl-1">
                    {s}
                  </li>
                ))}
              </ol>
              <p className="text-[15px] text-ink-2 md:text-[13px]">
                No New Access Token button? Your district has turned tokens off.{" "}
                <a href={TOKENS_OFF_MAIL} className={`${link} py-3 md:py-0`}>
                  Email us
                </a>{" "}
                and we will set up the grade file you upload to Canvas yourself.
              </p>
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="canvas-token" className={label}>
                    Access token
                  </label>
                  <a href={WHY_TOKEN_HREF} target="_blank" rel="noopener noreferrer" className={`${link} ${tap} text-[15px] md:text-[13px]`}>
                    Why a token?
                  </a>
                </div>
                <input id="canvas-token" type="password" autoComplete="off" spellCheck={false} autoCapitalize="off" value={token} onChange={(e) => setToken(e.target.value)} aria-invalid={error?.field === "token"} aria-describedby={error?.field !== "address" && error ? "canvas-error" : undefined} className={input} />
              </div>
              {error && (
                <p id="canvas-error" role="alert" className="text-[15px] text-bad md:text-[13px]">
                  {error.text}
                </p>
              )}
              <p className="text-[15px] text-ink-2 md:text-[13px]">{NOTHING_WRITTEN}</p>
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

