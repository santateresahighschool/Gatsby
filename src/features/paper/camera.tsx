"use client";

// Live viewfinder for Paper In (ADR 0035): asks for the back camera on mount (a laptop leads with Upload and a drop area instead), hands one captured frame up as a JPEG,
// and releases the camera on capture and on unmount. Without a camera or permission the viewfinder offers
// "Approve camera", which asks again; when the browser refuses outright it opens the upload picker instead.
// The timer counts 3, 2, 1 and then captures exactly like the shutter; a second tap cancels it.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Timer } from "lucide-react";
import { Button } from "@/ui/button";
import { DESKTOP_QUERY, refusedOutright } from "./camera-rules";

const CONSTRAINTS = { video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false };

async function permission(): Promise<PermissionState | undefined> {
  try {
    return (await navigator.permissions?.query({ name: "camera" as PermissionName }))?.state;
  } catch {
    return undefined; // browsers without a camera permission query fall back to the timing check
  }
}

function open(): Promise<MediaStream> {
  const devices = navigator.mediaDevices;
  return devices?.getUserMedia ? devices.getUserMedia(CONSTRAINTS) : Promise.reject(new Error("no camera API"));
}

function watchDesk(cb: () => void) {
  const q = window.matchMedia?.(DESKTOP_QUERY);
  q?.addEventListener("change", cb);
  return () => q?.removeEventListener("change", cb);
}

export function Camera({ note, onCapture, onUpload, onFile }: { note: string; onCapture: (frame: Blob) => void; onUpload: () => void; onFile: (file: File) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const [state, setState] = useState<"asking" | "live" | "off">("asking");
  const [cam, setCam] = useState(false); // true once someone picks the webcam on a laptop
  const desk = useSyncExternalStore(watchDesk, () => !!window.matchMedia?.(DESKTOP_QUERY).matches, () => false);
  const pick = desk && !cam;
  const [over, setOver] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const mounted = useRef(true);
  const latest = useRef(onCapture); // the timer fires 3s after its render, so it sends to the current shift
  useEffect(() => {
    latest.current = onCapture;
  }, [onCapture]);

  function release() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  function stopTimer() {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
    setCount(null);
  }

  function attach(s: MediaStream) {
    if (!video.current) return s.getTracks().forEach((t) => t.stop()); // unmounted while the prompt was open
    release();
    stream.current = s;
    video.current.srcObject = s;
  }

  useEffect(() => {
    let alive = true;
    mounted.current = true;
    if (window.matchMedia?.(DESKTOP_QUERY).matches) {
      // a laptop does not ask for the webcam until someone chooses it
      return () => {
        mounted.current = false;
      };
    }
    open()
      .then((s) => (alive ? attach(s) : s.getTracks().forEach((t) => t.stop())))
      .catch(() => alive && setState("off"));
    return () => {
      alive = false;
      mounted.current = false;
      if (tick.current) clearInterval(tick.current);
      release();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- ask once on mount; attach reads only refs

  async function webcam() {
    setCam(true);
    setState("asking");
    try {
      attach(await open());
    } catch {
      if (mounted.current) setState("off");
    }
  }

  async function approve() {
    const before = await permission(); // read first, so the picker opens as close to the tap as possible
    const t0 = Date.now();
    setState("asking");
    try {
      attach(await open());
    } catch {
      if (!mounted.current) return;
      setState("off");
      if (refusedOutright(Date.now() - t0, before)) onUpload();
    }
  }

  function capture() {
    stopTimer();
    const v = video.current;
    if (!stream.current || !v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    release();
    c.toBlob((b) => (b ? latest.current(b) : setState("off")), "image/jpeg", 0.92);
  }

  function timer() {
    if (tick.current) return stopTimer();
    let n = 3;
    setCount(n);
    tick.current = setInterval(() => (--n > 0 ? setCount(n) : capture()), 1000);
  }

  return (
    <div className="m-auto flex w-full max-w-[640px] flex-col gap-3 p-4">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-control bg-panel">
        <video ref={video} autoPlay playsInline muted onPlaying={() => setState("live")} aria-label="Camera" hidden={state === "off" || pick} className="h-full w-full object-cover" />
        {state === "off" && !pick && (
          <div className="absolute inset-0 grid place-items-center">
            <Button variant="outline" size="md" onClick={() => void approve()} className="max-[899px]:h-11 max-[899px]:px-4">
              Approve camera
            </Button>
          </div>
        )}
        {pick && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) onFile(f);
            }}
            className={`absolute inset-0 flex flex-col items-center justify-center gap-3 border border-dashed ${over ? "border-ink bg-ink/5" : "border-line"}`}
          >
            <Button variant="primary" size="md" onClick={onUpload}>
              Upload a photo
            </Button>
            <span className="text-[12px] text-ink-3">or drop it here</span>
            <button type="button" onClick={() => void webcam()} className="text-[12px] text-ink-3 underline underline-offset-2 hover:text-ink">
              Use webcam
            </button>
          </div>
        )}
        {count !== null && (
          <span aria-live="assertive" className="num pointer-events-none absolute inset-0 grid place-items-center bg-ink/40 text-[56px] font-medium text-white">
            {count}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
        <span className="num text-[12px] text-ink-3 max-[899px]:text-center">{note}</span>
        {!pick && (
        <div className="flex items-center gap-2 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
          <Button
            variant="quiet"
            size="md"
            onClick={() => {
              stopTimer();
              onUpload();
            }}
            className="max-[899px]:h-11"
          >
            Upload
          </Button>
          <div className="flex gap-2">
            <Button variant={count === null ? "outline" : "ink"} size="md" onClick={timer} disabled={state !== "live"} aria-label={count === null ? "Timer" : "Cancel timer"} aria-pressed={count !== null} className="max-[899px]:h-11 max-[899px]:w-11">
              <Timer size={16} aria-hidden />
            </Button>
            <Button variant="primary" size="md" onClick={capture} disabled={state !== "live"} className="max-[899px]:h-11 max-[899px]:flex-1 max-[899px]:text-[16px]">
              Capture
            </Button>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
