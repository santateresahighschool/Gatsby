"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { renderSVG } from "uqr";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { Button } from "@/ui/button";
import type { KioskCode } from "@/db";
import { refreshKioskCode } from "./actions";

const WINDOW_MS = 30_000;
const REFRESH_MS = 5_000;

type Props = { shiftId: string; initial: KioskCode; title: string; when: string; here: number; out: number; pending: string[] };

export function KioskView({ shiftId, initial, title, when, here: h0, out, pending }: Props) {
  const router = useRouter();
  const [kiosk, setKiosk] = useState(initial);
  const [here, setHere] = useState(h0);
  const [feed, setFeed] = useState<string[]>([]);
  const [queue, setQueue] = useState(pending);
  const [typing, setTyping] = useState(false);
  const [pin, setPin] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The server owns the code; the screen only asks for the current one.
  useEffect(() => {
    const id = setInterval(() => refreshKioskCode(shiftId).then(setKiosk, () => {}), REFRESH_MS);
    return () => clearInterval(id);
  }, [shiftId]);

  useEffect(() => {
    const id = setTimeout(() => refreshKioskCode(shiftId).then(setKiosk, () => {}), kiosk.secondsLeft * 1000 + 150);
    return () => clearTimeout(id);
  }, [shiftId, kiosk]);

  const arrive = useCallback((name: string) => {
    setQueue((q) => q.filter((n) => n !== name));
    setHere((n) => n + 1);
    setFeed((f) => [name, ...f].slice(0, 3));
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setQueue((q) => {
        if (q.length === 0) return q;
        const [first, ...rest] = q;
        setHere((n) => n + 1);
        setFeed((f) => [first, ...f].slice(0, 3));
        return rest;
      });
    }, 12_000);
    return () => clearInterval(id);
  }, []);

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

  const svg = useMemo(() => renderSVG(`https://gatsby.app/c/${kiosk.code}`, { border: 0, ecc: "M" }), [kiosk.code]);
  const matches = queue.filter((n) => n.toLowerCase().includes(query.toLowerCase())).slice(0, 5);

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
          {feed.map((n) => (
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
          {matches.map((n) => (
            <button
              key={n}
              onClick={() => {
                arrive(n);
                setTyping(false);
                setQuery("");
              }}
              className="flex h-12 w-full items-center rounded-menu px-3 text-left text-[16px] hover:bg-panel"
            >
              {n}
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
