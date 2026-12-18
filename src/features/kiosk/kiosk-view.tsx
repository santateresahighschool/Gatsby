"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { renderSVG } from "uqr";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { Button } from "@/ui/button";
import type { KioskCode } from "@/db";
import { checkInByName, refreshKiosk } from "./actions";

const WINDOW_MS = 30_000;
const REFRESH_MS = 5_000;

type Person = { id: string; name: string };
type Props = { shiftId: string; origin: string; initial: KioskCode; title: string; when: string; here: number; out: number; pending: Person[]; demo?: boolean };

// A refused name check-in, in the student's words; the database's code is the key.
const REFUSED: Record<string, string> = {
  outside_window: "Check-in isn't open for this shift right now.",
  shift_not_today: "Check-in isn't open for this shift right now.",
  already_checked_in: "You're already checked in.",
  not_signed_up: "You're not signed up for this shift. Ask a teacher.",
  waitlisted_cannot_attend: "You're on the waitlist. Ask a teacher.",
};

export function KioskView({ shiftId, origin, initial, title, when, here: h0, out: o0, pending, demo = false }: Props) {
  const router = useRouter();
  const [kiosk, setKiosk] = useState(initial);
  const [here, setHere] = useState(h0);
  const [out, setOut] = useState(o0);
  const [feed, setFeed] = useState<string[]>([]);
  const [queue, setQueue] = useState(pending);
  const [notice, setNotice] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [pin, setPin] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = !demo;
  const queued = useRef(pending);
  useEffect(() => {
    queued.current = queue;
  }, [queue]);

  // The server owns the code and the counts; the screen only asks for the current ones.
  const refresh = useCallback(() => {
    if (!live) return;
    refreshKiosk(shiftId).then((r) => {
      setKiosk(r.kiosk);
      setHere(r.here);
      setOut(r.out);
      const still = new Set(r.pending.map((p) => p.id));
      const arrived = queued.current.filter((p) => !still.has(p.id)).map((p) => p.name);
      if (arrived.length) setFeed((f) => [...arrived, ...f.filter((n) => !arrived.includes(n))].slice(0, 3));
      setQueue(r.pending);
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

  const arrive = useCallback(
    (p: Person) => {
      setQueue((q) => q.filter((x) => x.id !== p.id));
      setHere((n) => n + 1);
      setFeed((f) => [p.name, ...f.filter((n) => n !== p.name)].slice(0, 3));
      if (!live) return;
      checkInByName(shiftId, p.id).then((r) => {
        if (r.ok) return;
        setQueue((q) => (q.some((x) => x.id === p.id) ? q : [...q, p]));
        setHere((n) => n - 1);
        setFeed((f) => f.filter((n) => n !== p.name));
        setNotice(REFUSED[r.error] ?? "That didn't go through. Ask a teacher.");
      });
    },
    [live, shiftId],
  );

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
  const matches = queue.filter((p) => p.name.toLowerCase().includes(query.toLowerCase())).slice(0, 5);

  return (
    <div className="flex h-dvh flex-col items-center justify-between px-10 py-10 text-center">
      <div
        className="select-none"
        onPointerDown={() => (press.current = setTimeout(() => setPin(""), 900))}
        onPointerUp={() => press.current && clearTimeout(press.current)}
        onPointerLeave={() => press.current && clearTimeout(press.current)}
      >
        <h1 className="display text-[40px] leading-tight">{title}</h1>
        <p className="num mt-1 text-[20px] text-ink-2">{when}</p>
      </div>

      <div className="flex flex-col items-center gap-6">
        <div className="aspect-square h-[54dvh] rounded-[16px] border border-line bg-white p-6">
          {svg ? (
            <div className="size-full [&>svg]:size-full" style={{ color: "oklch(0.22 0.01 285)" }} dangerouslySetInnerHTML={{ __html: svg }} />
          ) : null}
        </div>
        <div className="h-[3px] w-[min(54dvh,600px)] overflow-hidden rounded-full bg-line">
          <div
            key={kiosk.code}
            className="h-full origin-left bg-ink-3"
            style={{ animation: `sweep ${WINDOW_MS}ms linear forwards`, animationDelay: `-${WINDOW_MS - kiosk.secondsLeft * 1000}ms` }}
          />
        </div>
      </div>

      <div className="flex flex-col items-center gap-4">
        <p className="num text-[22px] text-ink-2">
          <b className="font-semibold text-ink">{here}</b> here now · {out} checked out
        </p>
        <div className="flex h-9 gap-2.5">
          {notice ? (
            <span role="status" className="rise rounded-full bg-panel px-4 py-2 text-[15px] leading-none font-medium text-bad">
              {notice}
            </span>
          ) : feed.map((n) => (
            <span key={n} className="rise rounded-full bg-wash px-3.5 py-2 text-[15px] leading-none font-medium text-accent">
              {n} checked in
            </span>
          ))}
        </div>
        <button onClick={() => setTyping(true)} className="flex items-center gap-2 text-[15px] text-ink-3">
          Type your name <Kbd>N</Kbd>
        </button>
      </div>

      <Dialog open={typing} onOpenChange={setTyping} title="Type your name" top="20vh">
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Your name"
          className="h-14 w-full rounded-t-sheet border-b border-line bg-transparent px-5 text-[18px] outline-none placeholder:text-ink-3"
        />
        <div className="p-2">
          {matches.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                arrive(p);
                setTyping(false);
                setQuery("");
              }}
              className="flex h-12 w-full items-center rounded-menu px-3 text-left text-[16px] hover:bg-panel"
            >
              {p.name}
            </button>
          ))}
          {matches.length === 0 && <p className="px-3 py-3 text-ink-3">No match. Ask a teacher.</p>}
        </div>
      </Dialog>

      <Dialog open={pin !== null} onOpenChange={(v) => !v && setPin(null)} title="Teacher PIN" top="24vh" className="w-[min(320px,calc(100vw-32px))]">
        <div className="flex flex-col gap-4 p-5">
          <input
            autoFocus
            inputMode="numeric"
            type="password"
            maxLength={4}
            value={pin ?? ""}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            placeholder="PIN"
            className="num h-12 rounded-control border border-line px-3 text-center text-[20px] tracking-[0.5em] outline-none focus:border-accent"
          />
          <Button size="md" variant="primary" disabled={(pin ?? "").length < 4} onClick={() => router.push("/teacher")}>
            Exit kiosk
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
