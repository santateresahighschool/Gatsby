import { ChevronDown, Plus } from "lucide-react";
import { Glyph, type GlyphState } from "@/ui/glyph";
import { cn } from "@/lib/cn";

// A faint full-bleed band that collapses its rows; the plus creates inside the group.
export function GroupHeader({
  glyph,
  label,
  meta,
  count,
  open,
  onToggle,
  onAdd,
  addLabel,
  onCopy,
  sticky,
}: {
  glyph?: GlyphState;
  label: string;
  meta?: string;
  count: string;
  open: boolean;
  onToggle: () => void;
  onAdd?: () => void;
  addLabel?: string;
  onCopy?: () => void;
  sticky?: boolean;
}) {
  return (
    <div className={cn("group/head flex h-8 items-center bg-panel pr-3 pl-3 max-[899px]:h-auto max-[899px]:min-h-12 max-[899px]:py-1", sticky && "sticky top-7 z-10 max-[899px]:top-0 max-[899px]:border-b max-[899px]:border-line/70 max-[899px]:shadow-[0_6px_8px_-6px_oklch(0_0_0/0.10)]")}>
      <button onClick={onToggle} aria-expanded={open} className="flex h-full min-w-0 flex-1 items-center gap-2 text-left max-[899px]:min-h-10 max-[899px]:flex-wrap max-[899px]:gap-y-0">
        <ChevronDown
          size={14}
          strokeWidth={1.5}
          className={cn("shrink-0 text-ink-3 transition-transform ease-out-expo", !open && "-rotate-90")}
        />
        {glyph && <Glyph state={glyph} />}
        <span className="truncate text-[13px] font-medium max-[899px]:flex-1 max-[899px]:text-[16px]">{label}</span>
        {meta && <span className="truncate text-[13px] text-ink-3 max-[899px]:order-last max-[899px]:basis-full max-[899px]:pl-11 max-[899px]:text-[14px]">{meta}</span>}
        <span className="num text-[13px] text-ink-3 max-[899px]:text-[14px]">{count}</span>
      </button>
      {onCopy && (
        <button
          onClick={onCopy}
          className="mr-1 h-6 rounded-control px-2 text-[12px] text-ink-3 opacity-0 hover:bg-line hover:text-ink focus-visible:opacity-100 group-hover/head:opacity-100 max-[899px]:hidden"
        >
          Copy names
        </button>
      )}
      {onAdd && (
        <button
          aria-label={addLabel ?? "New shift"}
          onClick={onAdd}
          className="grid size-6 place-items-center max-[899px]:size-11 rounded-control text-ink-3 hover:bg-line hover:text-ink"
        >
          <Plus size={15} strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}
