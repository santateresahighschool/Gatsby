"use client";

import { AppWindow, Keyboard, LogOut, Maximize, Pause, Play, RefreshCw } from "lucide-react";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";

// The kiosk's one quiet control: everything a teacher might need, nothing a student sees by default.
export type MenuAction = "name" | "code" | "pause" | "window" | "full" | "exit";

const ROWS: { id: MenuAction; label: string; icon: typeof Keyboard; key?: string }[] = [
  { id: "name", label: "Check in by name", icon: Keyboard, key: "N" },
  { id: "code", label: "New code now", icon: RefreshCw },
  { id: "pause", label: "Pause check-in", icon: Pause },
  { id: "window", label: "Open in a new window", icon: AppWindow },
  { id: "full", label: "Full screen", icon: Maximize },
  { id: "exit", label: "Exit kiosk", icon: LogOut },
];

export function KioskMenu({ open, onClose, onPick, hide, paused = false }: { open: boolean; onClose: () => void; onPick: (a: MenuAction) => void; hide: MenuAction[]; paused?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()} title="Kiosk" top="20vh" className="w-[min(320px,calc(100vw-32px))]">
      <div className="p-2">
        {ROWS.filter((r) => !hide.includes(r.id) && !(paused && ["code", "name"].includes(r.id))).map(({ id, label: base, icon, key }) => {
          const resume = id === "pause" && paused;
          const Icon = resume ? Play : icon;
          const label = resume ? "Resume check-in" : base;
          return (
            <button
              key={id}
              onClick={() => (onClose(), onPick(id))}
              className="flex h-12 w-full items-center gap-3 rounded-menu px-3 text-left text-[16px] text-ink hover:bg-panel"
            >
              <Icon size={18} strokeWidth={1.5} className="text-ink-3" />
              <span className="flex-1">{label}</span>
              {key && <Kbd>{key}</Kbd>}
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}

// A second window for a monitor at the door; named per shift so asking twice focuses the one already open.
export function openKioskWindow(shiftId: string) {
  window.open(`/kiosk/${shiftId}?window=1`, `gatsby-kiosk-${shiftId}`, "popup,width=960,height=1080");
}
