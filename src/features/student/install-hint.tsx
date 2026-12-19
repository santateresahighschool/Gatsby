"use client";

import { X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { isStandalone, useDeviceChoice } from "@/lib/device";
import { Button } from "@/ui/button";

// Safari on an iPhone, not another browser's shell or an app's in-app browser, which cannot add to the Home Screen the same way.
const IN_APP = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Snapchat|Line\//;
const eligible = () => /iPhone|iPod/.test(navigator.userAgent) && /Safari\//.test(navigator.userAgent) && !IN_APP.test(navigator.userAgent) && !isStandalone();
const noop = () => () => {};

// iOS has no install prompt, so a signed-in student in iPhone Safari sees this one line until they close it (ADR 0069).
export function InstallHint() {
  const show = useSyncExternalStore(noop, eligible, () => false);
  const [seen, setSeen] = useDeviceChoice("install-hint", "new", ["new", "closed"]);
  if (!show || seen === "closed") return null;
  return (
    <div className="mx-5 mt-3 flex items-center gap-2 rounded-control bg-panel py-1 pl-3 text-[13px] text-ink-2 min-[900px]:hidden">
      <p className="min-w-0 flex-1">Tap Share, then Add to Home Screen.</p>
      <Button aria-label="Close" className="size-11 shrink-0 px-0" onClick={() => setSeen("closed")}>
        <X size={16} aria-hidden />
      </Button>
    </div>
  );
}
