"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { renderSVG } from "uqr";
import { Dialog } from "@/ui/dialog";
import { write } from "@/lib/write";
import type { DoorName, KioskLive } from "@/db/types";
import { checkInByName, findNames, newCode } from "./actions";
import { currentCode, phase, shiftTimer, stopwatch } from "./clock";
import { KioskMenu, openKioskWindow, type MenuAction } from "./kiosk-menu";
import { NameDialog, PinField, pinRefused } from "./kiosk-name";
import { useKioskLive } from "./use-kiosk-live";

type Props = { shiftId: string; origin: string; initial: KioskLive; title: string; when: string; popup?: boolean; demo?: boolean };

// A refused name check-in, in the student's words; the database's code is the key.
const REFUSED: Record<string, string> = {
  outside_window: "Check-in isn't open for this shift right now.",
  shift_not_today: "Check-in isn't open for this shift right now.",
  already_checked_in: "You're already checked in.",
  not_signed_up: "You're not signed up for this shift. Ask a teacher.",
  waitlisted_cannot_attend: "You're on the waitlist. Ask a teacher.",
};

// The screen at the door: the shift, the code, a thin bar for its 30 seconds, the shift timer and the counts.
// Everything else sits behind one quiet control (ADR 0057).
export function KioskView({ shiftId, origin, initial, title, when, popup = false, demo = false }: Props) {
  const router = useRouter();
  const live = !demo;
  const { prep, counts, now, stale, sync } = useKioskLive(shiftId, initial, live);
  const [arrived, setArrived] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [typing, setTyping] = useState(false);
  const [pin, setPin] = useState<string | null>(null);
  const [exitError, setExitError] = useState<string | null>(null);
  const [exiting, setExiting] = useState(false);
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);

  const code = currentCode(prep, now);
  const at = phase(prep, now);
  const timer = shiftTimer(prep, now);
  const feed = [...arrived, ...counts.recent.filter((n) => !arrived.includes(n))].slice(0, 3);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  // A typed-name arrival shows at once; on a refusal the next poll's numbers replace the guess.
  const arrive = useCallback(
    (p: DoorName, unlock: string) => {
      setArrived((f) => [p.display_name, ...f.filter((n) => n !== p.display_name)].slice(0, 3));
      if (!live) return;
      const failed = (error: string) => (setNotice(REFUSED[error] ?? "That didn't go through. Ask a teacher."), sync());
      checkInByName(shiftId, unlock, p.person_id).then((r) => (r.ok ? sync() : failed(r.error)), () => failed("failed"));
    },
    [live, shiftId, sync],
  );

  const leave = () => (popup ? window.close() : router.push("/teacher"));
  const exit = () => {
    if (!live) return leave();
    setExiting(true);
    findNames(shiftId, pin ?? "", "").then((r) => {
      setExiting(false);
      if (r.ok) return leave();
      setExitError(pinRefused(r.error));
      setPin("");
    }, () => (setExiting(false), setExitError(pinRefused("failed"))));
  };

  const pick = (a: MenuAction) => {
    if (a === "name") setTyping(true);
    if (a === "window") openKioskWindow(shiftId);
    if (a === "full") document.documentElement.requestFullscreen?.().catch(() => setNotice("Full screen isn't available here."));
    if (a === "exit") setPin("");
    if (a === "code" && live) {
      write({ label: "New code", key: `kiosk:${shiftId}:code`, quiet: true, apply: () => {}, revert: () => {}, commit: () => newCode(shiftId), fail: "Could not make a new code" }).then(() => sync(true));
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing || menu || pin !== null || e.key.toLowerCase() !== "n") return;
      e.preventDefault();
      setTyping(true);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [typing, menu, pin]);

  const svg = useMemo(() => (code ? renderSVG(`${origin}/c/${code.code}`, { border: 0, ecc: "M" }) : ""), [origin, code?.code]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = code ? Math.max(0, (code.until - now) / prep.windowMs) : 0;
  const dim = at === "open" && (stale || !code);

  return (
    <div className="relative flex h-dvh flex-col items-center justify-between overflow-hidden px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+24px)] text-center sm:px-10 sm:py-10">
      <button
        aria-label="Kiosk menu"
        onClick={() => setMenu(true)}
        className="absolute top-[calc(env(safe-area-inset-top)+12px)] right-3 flex size-11 items-center justify-center rounded-full text-ink-3 hover:bg-panel hover:text-ink"
      >
        <Ellipsis size={20} strokeWidth={1.5} />
      </button>

      <div
        className="select-none px-10"
        onPointerDown={() => (press.current = setTimeout(() => setPin(""), 900))}
        onPointerUp={() => press.current && clearTimeout(press.current)}
        onPointerLeave={() => press.current && clearTimeout(press.current)}
      >
        <h1 className="display text-[28px] leading-tight text-balance sm:text-[40px]">{title}</h1>
        <p className="num mt-1 text-[16px] text-ink-2 text-balance sm:text-[20px]">{when}</p>
      </div>

      <div className="flex w-full flex-col items-center gap-4 sm:gap-6">
        {at === "open" ? (
          <>
            <div className={`relative aspect-square w-[min(54dvh,100%)] rounded-[16px] border border-line bg-white p-4 transition-opacity sm:p-6 ${dim ? "opacity-30" : ""}`}>
              {svg && <div role="img" aria-label="Check-in code" className="size-full [&>svg]:size-full" style={{ color: "oklch(0.22 0.01 285)" }} dangerouslySetInnerHTML={{ __html: svg }} />}
            </div>
            <div className="h-[3px] w-[min(54dvh,100%)] overflow-hidden rounded-full bg-line">
              <div className="h-full origin-left bg-ink-3 transition-transform duration-[250ms] ease-linear" style={{ transform: `scaleX(${left})` }} />
            </div>
            <p role="status" className="text-[16px] text-ink-2 sm:text-[20px]">{dim ? "Reconnecting" : "Scan to check in or out"}</p>
          </>
        ) : (
          <p className="display text-[28px] text-ink-2 sm:text-[40px]">
            {at === "early" ? `Check-in opens in ${stopwatch(prep.opensAt - now)}` : "This shift has ended"}
          </p>
        )}
      </div>

      <div className="flex flex-col items-center gap-3">
        <p className="num text-[17px] text-ink-2 sm:text-[22px]">
          {timer.label} <b className="font-semibold text-ink">{timer.value}</b>
          <span className="text-ink-3"> · </span>
          <b className="font-semibold text-ink">{counts.here}</b> of {counts.expected} here{counts.out > 0 && ` · ${counts.out} out`}
        </p>
        <div className="flex h-9 max-w-full gap-2.5 overflow-hidden">
          {notice ? (
            <span role="status" className="rise rounded-full bg-panel px-4 py-2 text-[15px] leading-none font-medium text-bad">{notice}</span>
          ) : feed.map((n) => (
            <span key={n} className="rise truncate rounded-full bg-wash px-3.5 py-2 text-[15px] leading-none font-medium text-accent">{n} checked in</span>
          ))}
        </div>
      </div>

      <KioskMenu open={menu} onClose={() => setMenu(false)} onPick={pick} hide={popup ? ["window"] : []} />
      <NameDialog open={typing} onClose={() => setTyping(false)} shiftId={shiftId} live={live} onPick={arrive} />
      <Dialog open={pin !== null} onOpenChange={(v) => !v && (setPin(null), setExitError(null))} title="Teacher PIN" top="24vh" className="w-[min(320px,calc(100vw-32px))]">
        <PinField pin={pin ?? ""} setPin={setPin} error={exitError} busy={exiting} label="Exit kiosk" onSubmit={exit} />
      </Dialog>
    </div>
  );
}
