"use client";

import { PanelRight, PanelRightClose } from "lucide-react";
import { useDeviceChoice } from "@/lib/device";
import { Segmented } from "./header";
import { ContextPanel, HelpPanel, LivePanel } from "./rail-panels";
import { Tip } from "./tip";

const TABS = [
  { id: "context", label: "Context" },
  { id: "live", label: "Live" },
  { id: "help", label: "Help" },
] as const;
type Tab = (typeof TABS)[number]["id"];

// The right rail is three candidates behind one door, closed until someone opens it: what the highlighted row is, what is happening at the
// doors right now, and the keys and guides for the screen you are on. Which one earns the space is for the people using it to say.
export function useRightRail() {
  const [open, setOpen] = useDeviceChoice("right-rail", "shut", ["open", "shut"]);
  const [tab, setTab] = useDeviceChoice<Tab>("right-rail-tab", "context", TABS.map((t) => t.id));
  return { open: open === "open", toggle: () => setOpen(open === "open" ? "shut" : "open"), tab, setTab };
}

export function RailToggle() {
  const { open, toggle } = useRightRail();
  const Icon = open ? PanelRightClose : PanelRight;
  return (
    <Tip label={open ? "Hide side panel" : "Show side panel"} k="]" align="end" className="max-[1099px]:hidden">
      <button onClick={toggle} aria-label={open ? "Hide side panel" : "Show side panel"} className="flex size-7 items-center justify-center rounded-control text-ink-3 hover:bg-black/[0.04] hover:text-ink">
        <Icon size={15} strokeWidth={1.5} />
      </button>
    </Tip>
  );
}

export function RightRail() {
  const { open, tab, setTab } = useRightRail();
  if (!open) return null;
  return (
    <aside aria-label="Side panel" className="my-2 mr-2 hidden w-72 shrink-0 flex-col overflow-hidden rounded-menu border border-line bg-bg min-[1100px]:flex">
      <div className="flex h-11 shrink-0 items-center border-b border-line px-3">
        <Segmented items={[...TABS]} value={tab} onChange={setTab} />
      </div>
      <div className="scroll-y min-h-0 flex-1 px-4 py-3 text-[13px]">
        {tab === "context" ? <ContextPanel /> : tab === "live" ? <LivePanel /> : <HelpPanel />}
      </div>
    </aside>
  );
}
