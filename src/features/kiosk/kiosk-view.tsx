"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { renderSVG } from "uqr";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import type { KioskCode } from "@/db";
import type { DoorName } from "@/db/types";
import { checkInByName, findNames, refreshKiosk } from "./actions";
import { NameDialog, PinField, pinRefused } from "./kiosk-name";

const WINDOW_MS = 30_000;
const REFRESH_MS = 5_000;

type Props = { shiftId: string; origin: string; initial: KioskCode; title: string; when: string; here: number; out: number; recent: string[]; demo?: boolean };

// A refused name check-in, in the student's words; the database's code is the key.
const REFUSED: Record<string, string> = {
  outside_window: "Check-in isn't open for this shift right now.",
  shift_not_today: "Check-in isn't open for this shift right now.",
  already_checked_in: "You're already checked in.",
  not_signed_up: "You're not signed up for this shift. Ask a teacher.",
  waitlisted_cannot_attend: "You're on the waitlist. Ask a teacher.",
};

export function KioskView({ shiftId, origin, initial, title, when, here: h0, out: o0, recent, demo = false }: Props) {
  const router = useRouter();
  const [kiosk, setKiosk] = useState(initial);
  const [here, setHere] = useState(h0);
  const [out, setOut] = useState(o0);
  const [feed, setFeed] = useState(recent);
  const [notice, setNotice] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [pin, setPin] = useState<string | null>(null);
  const [exitError, setExitError] = useState<string | null>(null);
  const [exiting, setExiting] = useState(false);
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = !demo;

  // The server owns the code and the counts; the screen only asks for the current ones.
  const refresh = useCallback(() => {
    if (!live) return;
    refreshKiosk(shiftId).then((r) => {
      setKiosk(r.kiosk);
      setHere(r.here);
      setOut(r.out);
      setFeed(r.recent);
      // A missed poll is retried on the next tick; the screen keeps the last numbers it had.
    }, () => {});
  }, [live, shiftId]);

  useEffect(() => {
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    const id = setTimeout(refresh, kiosk.secondsLeft * 1000 + 150);
    return () => clearTimeout(id);
  }, [refresh, kiosk]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  // Shown at once; on a refusal the server's numbers replace the guess.
  const arrive = useCallback(
    (p: DoorName, unlock: string) => {
      setHere((n) => n + 1);
      setFeed((f) => [p.display_name, ...f.filter((n) => n !== p.display_name)].slice(0, 3));
      if (!live) return;
      const failed = (error: string) => {
        setNotice(REFUSED[error] ?? "That didn't go through. Ask a teacher.");
        refresh();
      };
      checkInByName(shiftId, unlock, p.person_id).then((r) => r.ok || failed(r.error), () => failed("failed"));
    },
    [live, shiftId, refresh],
  );

  const exit = () => {
    if (!live) return router.push("/teacher");
    setExiting(true);
    findNames(shiftId, pin ?? "", "").then((r) => {
      setExiting(false);
      if (r.ok) return router.push("/teacher");
      setExitError(pinRefused(r.error));
      setPin("");
    }, () => (setExiting(false), setExitError(pinRefused("failed"))));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing || pin !== null) return;
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        setTyping(true);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [typing, pin]);

  const svg = useMemo(() => renderSVG(`${origin}/c/${kiosk.code}`, { border: 0, ecc: "M" }), [origin, kiosk.code]);

  return (
    <div className="flex h-dvh flex-col items-center justify-between overflow-hidden px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+24px)] text-center sm:px-10 sm:py-10">
      <div
        className="select-none"
        onPointerDown={() => (press.current = setTimeout(() => setPin(""), 900))}
        onPointerUp={() => press.current && clearTimeout(press.current)}
        onPointerLeave={() => press.current && clearTimeout(press.current)}
      >
        <h1 className="display text-[28px] leading-tight text-balance sm:text-[40px]">{title}</h1>
        <p className="num mt-1 text-[16px] text-ink-2 text-balance sm:text-[20px]">{when}</p>
      </div>

      <div className="flex w-full flex-col items-center gap-4 sm:gap-6">
        <div className="aspect-square w-[min(54dvh,100%)] rounded-[16px] border border-line bg-white p-4 sm:p-6">
          {svg ? (
            <div className="size-full [&>svg]:size-full" style={{ color: "oklch(0.22 0.01 285)" }} dangerouslySetInnerHTML={{ __html: svg }} />
          ) : null}
        </div>
        <div className="h-[3px] w-[min(54dvh,100%)] overflow-hidden rounded-full bg-line">
          <div
            key={kiosk.code}
            className="h-full origin-left bg-ink-3"
            style={{ animation: `sweep ${WINDOW_MS}ms linear forwards`, animationDelay: `-${WINDOW_MS - kiosk.secondsLeft * 1000}ms` }}
          />
        </div>
      </div>

      <div className="flex flex-col items-center gap-4">
        <p className="num text-[18px] text-ink-2 sm:text-[22px]">
          <b className="font-semibold text-ink">{here}</b> here now · {out} checked out
        </p>
        <div className="flex h-9 max-w-full gap-2.5 overflow-hidden">
          {notice ? (
            <span role="status" className="rise rounded-full bg-panel px-4 py-2 text-[15px] leading-none font-medium text-bad">
              {notice}
            </span>
          ) : feed.map((n) => (
            <span key={n} className="rise truncate rounded-full bg-wash px-3.5 py-2 text-[15px] leading-none font-medium text-accent">
              {n} checked in
            </span>
          ))}
        </div>
        <button onClick={() => setTyping(true)} className="flex h-12 items-center gap-2 rounded-control bg-panel px-5 text-[16px] font-medium text-ink active:scale-[0.98]">
          Type your name <Kbd>N</Kbd>
        </button>
      </div>

      <NameDialog open={typing} onClose={() => setTyping(false)} shiftId={shiftId} live={live} onPick={arrive} />

      <Dialog
        open={pin !== null}
        onOpenChange={(v) => !v && (setPin(null), setExitError(null))}
        title="Teacher PIN"
        top="24vh"
        className="w-[min(320px,calc(100vw-32px))]"
      >
        <PinField pin={pin ?? ""} setPin={setPin} error={exitError} busy={exiting} label="Exit kiosk" onSubmit={exit} />
      </Dialog>
    </div>
  );
}
