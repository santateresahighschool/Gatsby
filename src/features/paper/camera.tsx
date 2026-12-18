"use client";

// Live viewfinder for Paper In (ADR 0035): asks for the back camera on mount, hands one captured frame up as a JPEG,
// and releases the camera on capture and on unmount. Without a camera or permission it becomes the upload button.

import { useEffect, useRef, useState } from "react";
import { Empty } from "@/ui/feedback";
import { Button } from "@/ui/button";

export function Camera({ note, onCapture, onUpload }: { note: string; onCapture: (frame: Blob) => void; onUpload: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"asking" | "live" | "off">("asking");

  function release() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  useEffect(() => {
    let alive = true;
    const devices = navigator.mediaDevices;
    (devices?.getUserMedia
      ? devices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      : Promise.reject(new Error("no camera API"))
    )
      .then((s) => {
        if (!alive) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        video.current!.srcObject = s;
      })
      .catch(() => alive && setState("off"));
    return () => {
      alive = false;
      release();
    };
  }, []);

  function capture() {
    const v = video.current;
    if (!stream.current || !v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    release();
    c.toBlob((b) => (b ? onCapture(b) : setState("off")), "image/jpeg", 0.92);
  }

  if (state === "off")
    return (
      <Empty action="Upload photo" onAction={onUpload}>
        {note}
      </Empty>
    );

  return (
    <div className="m-auto flex w-full max-w-[640px] flex-col gap-3 p-4">
      <video ref={video} autoPlay playsInline muted onPlaying={() => setState("live")} aria-label="Camera" className="aspect-[4/3] w-full rounded-control bg-panel object-cover" />
      <div className="flex items-center justify-between gap-3 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
        <span className="num text-[12px] text-ink-3 max-[899px]:text-center">{note}</span>
        <div className="flex items-center gap-2 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
          <Button variant="quiet" size="md" onClick={onUpload} className="max-[899px]:h-11">
            Upload
          </Button>
          <Button variant="primary" size="md" onClick={capture} disabled={state !== "live"} className="max-[899px]:h-11 max-[899px]:text-[16px]">
            Capture
          </Button>
        </div>
      </div>
    </div>
  );
}
