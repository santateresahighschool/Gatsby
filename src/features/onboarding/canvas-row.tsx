"use client";

import { useState } from "react";
import { Button } from "@/ui/button";
import { CanvasPanel } from "./canvas-panel";

// The Settings row for the Canvas connection: which course is connected and the button that opens the walkthrough.
export function CanvasRow({ courseName: initial }: { courseName: string | null }) {
  const [courseName, setCourseName] = useState(initial);
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 rounded-control px-2 py-1 text-[15px] md:min-h-9 md:text-[13px]">
      <span className="min-w-0 truncate">{courseName ?? "Canvas not connected"}</span>
      <Button onClick={() => setOpen(true)} className="h-11 md:h-7">
        {courseName ? "Reconnect" : "Connect"}
      </Button>
      {open && <CanvasPanel courseName={courseName} onClose={() => setOpen(false)} onChange={setCourseName} />}
    </div>
  );
}
