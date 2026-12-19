// The console preview's sidebar: the real console rail (src/features/teacher/shell.tsx) row for row, with only Signups, Review and Students wired. On phones it is a strip of those three.
import { Calendar, FileScan, Inbox, ListChecks, ListFilter, Monitor, Search, Settings, Sun, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Kbd } from "@/ui/kbd";
import { RailBrand } from "@/ui/rail";
import { useMod } from "@/lib/device";

export type Tab = "review" | "signups" | "students";
export const TAB_LABEL: Record<Tab, string> = {
  signups: "Signups",
  review: "Review",
  students: "Students",
};

// [label, icon, wired tab]. Same order and icons as the real rail.
const MAIN: [string, LucideIcon, Tab?][] = [
  ["Today", Sun],
  ["Review", Inbox, "review"],
  ["Signups", ListChecks, "signups"],
  ["Calendar", Calendar],
  ["Students", Users, "students"],
  ["Paper", FileScan],
];
const VIEWS: [string, LucideIcon][] = [
  ["Missing check-out", ListFilter],
  ["Behind pace", ListFilter],
];
const FOOT: [string, LucideIcon][] = [
  ["Settings", Settings],
  ["Kiosk", Monitor],
];

const row = "flex shrink-0 items-center gap-2 rounded-control px-2 text-[13px] text-ink-2 md:h-7";

function Still({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  return (
    <span className={cn(row, "hidden md:flex")}>
      <Icon size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
      <span className="flex-1 truncate">{label}</span>
    </span>
  );
}

export function DemoNav({ clubName, tab, pending, onTab }: { clubName: string; tab: Tab; pending: number; onTab: (t: Tab) => void }) {
  const mod = useMod();
  return (
    <nav aria-label="Console" className="flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-panel p-2 md:w-[200px] md:flex-col md:gap-0.5 md:overflow-visible md:border-r md:border-b-0 lg:w-56">
      <span className="hidden md:block">
        <RailBrand name={clubName} />
      </span>
      <span className={cn(row, "mt-1 hidden md:flex")}>
        <Search size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
        <span className="flex-1">Search</span>
        <Kbd>{mod}K</Kbd>
      </span>
      <span className="hidden md:block md:h-1.5" />
      {MAIN.map(([label, Icon, id]) =>
        id ? (
          // token-ok: rail rows are plain buttons in a preview, not a feature screen
          <button key={label} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => onTab(id)} className={cn(row, "h-11 min-w-0 shrink flex-1 justify-center px-1.5 min-[360px]:px-2 transition-colors hover:bg-black/[0.04] md:flex-none md:justify-start", tab === id && "bg-black/[0.06] font-medium text-ink hover:bg-black/[0.06]")}>
            <Icon size={15} strokeWidth={1.5} className="shrink-0 text-ink-3 max-[399px]:hidden md:inline" />
            <span className="text-left md:flex-1 md:truncate">{label}</span>
            {id === "review" && pending > 0 && <span className="num rounded-full bg-black/[0.06] px-1.5 text-[11px] leading-4 text-ink-2">{pending}</span>}
          </button>
        ) : (
          <Still key={label} label={label} icon={Icon} />
        ),
      )}
      <span className="mt-5 mb-1 hidden px-2 text-[12px] text-ink-3 md:block">Views</span>
      {VIEWS.map(([label, Icon]) => (
        <Still key={label} label={label} icon={Icon} />
      ))}
      <span className="mt-auto hidden flex-col gap-0.5 md:flex">
        {FOOT.map(([label, Icon]) => (
          <Still key={label} label={label} icon={Icon} />
        ))}
      </span>
    </nav>
  );
}
