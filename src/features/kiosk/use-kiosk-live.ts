"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { KioskLive } from "@/db/types";
import { needsSync, phase, prepare, serverTime, type Prepared } from "./clock";
import { verdictOf } from "./poll-verdict";

const POLL_MS = 10_000; // paused, early or ended
const POLL_OPEN_MS = 3_500; // while the code is on screen, so a student who scans sees themselves within a few seconds
const TIMEOUT_MS = 8_000;
const STALE_MS = 25_000; // no good answer for this long reads as "Reconnecting"
const LOST_MS = 60_000; // and for this long it says it cannot reach Gatsby
const RELOAD_MS = 3 * 60_000; // and for this long, online and with the server answering, the page reloads itself

type Counts = Pick<KioskLive, "here" | "out" | "expected" | "recent">;

// Keeps a kiosk screen live for hours with no one touching it (ADR 0057). It polls a GET route with a timeout,
// resyncs the moment the tab is seen again, the window gets focus or the network returns, holds a screen wake
// lock where the browser has one, and reloads the page as a last resort. The QR itself is driven by `now`,
// server time ticking four times a second, so it changes on the dot from the prepared codes.
export function useKioskLive(shiftId: string, first: KioskLive, live: boolean) {
  const [prep, setPrep] = useState<Prepared>(() => prepare(first, Date.now(), Date.now()));
  const [counts, setCounts] = useState<Counts>(first);
  const [now, setNow] = useState(() => Date.parse(first.serverNow));
  const [stale, setStale] = useState(false);
  const [lost, setLost] = useState(false);
  const [gone, setGone] = useState(false);
  const probed = useRef(0);
  const lastOk = useRef(0);
  const inflight = useRef<AbortController | null>(null);
  const lastTry = useRef(0);

  // `force` is for right after a change the screen made itself (a new code): it drops a request already on its way,
  // which may carry the old codes, and skips the two second gap.
  const sync = useCallback(async (force?: unknown) => {
    if (!live) return;
    if (force === true) inflight.current?.abort();
    // One request at a time, and at most one every two seconds, so a dead network is not hammered.
    else if (inflight.current || Date.now() - lastTry.current < 2_000) return;
    lastTry.current = Date.now();
    const ctl = new AbortController();
    inflight.current = ctl;
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    const sent = Date.now();
    try {
      const res = await fetch(`/kiosk/${shiftId}/live`, { cache: "no-store", signal: ctl.signal });
      // Signed out (401, or the proxy's redirect to sign-in): reload so the page itself asks for sign-in.
      const verdict = verdictOf(res);
      if (verdict === "reload") return location.reload();
      if (verdict === "gone") return setGone(true);
      if (verdict === "fail") return;
      const body = (await res.json()) as KioskLive;
      setPrep(prepare(body, sent, Date.now()));
      setCounts(body);
      lastOk.current = Date.now();
      setStale(false);
      setGone(false);
    } catch {
      // A timeout or a dropped network: the prepared codes carry the screen, and the next tick tries again.
    } finally {
      clearTimeout(timer);
      if (inflight.current === ctl) inflight.current = null;
    }
  }, [live, shiftId]);

  const open = phase(prep, now) === "open";
  useEffect(() => {
    if (!live) return;
    const poll = setInterval(sync, open ? POLL_OPEN_MS : POLL_MS);
    return () => clearInterval(poll);
  }, [live, sync, open]);

  useEffect(() => {
    if (!live) return;
    // The server-rendered codes carry no device offset and may be old (a restored tab), so ask at once.
    const kick = setTimeout(sync, 0);
    const wake = () => document.visibilityState === "visible" && sync();
    document.addEventListener("visibilitychange", wake);
    addEventListener("focus", sync);
    addEventListener("online", sync);
    addEventListener("pageshow", sync);
    return () => {
      clearTimeout(kick);
      document.removeEventListener("visibilitychange", wake);
      removeEventListener("focus", sync);
      removeEventListener("online", sync);
      removeEventListener("pageshow", sync);
    };
  }, [live, sync]);

  useEffect(() => {
    if (!lastOk.current) lastOk.current = Date.now();
    const id = setInterval(() => {
      if (!live) return;
      const t = Date.now();
      setNow(serverTime(prep, t));
      if (needsSync(prep, serverTime(prep, t))) sync();
      setStale(t - lastOk.current > STALE_MS);
      setLost(t - lastOk.current > LOST_MS);
      // Last resort, but only when the server answers: reloading into an outage leaves a page that never recovers.
      if (navigator.onLine && t - lastOk.current > RELOAD_MS && t - probed.current > 30_000) {
        probed.current = t;
        fetch(`/kiosk/${shiftId}/live`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) }).then(
          (res) => ["ok", "reload"].includes(verdictOf(res)) && location.reload(),
          () => {},
        );
      }
    }, 250);
    return () => clearInterval(id);
  }, [prep, live, sync, shiftId]);

  useWakeLock(live && phase(prep, now) !== "ended");
  return { prep, counts, now, stale, lost, gone, sync };
}

// The screen stays on while the kiosk is open. Browsers drop the lock when the tab hides, so it is asked for again.
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const ask = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((l) => {
        if (done) l.release().catch(() => {});
        else lock = l;
      }, () => {
        // Refused (low battery, no permission): the screen just follows its own sleep setting.
      });
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", ask);
      lock?.release().catch(() => {});
    };
  }, [on]);
}
