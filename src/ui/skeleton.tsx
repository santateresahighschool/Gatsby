import { cn } from "@/lib/cn";

// Panel blocks at the real view's row height under its real header, so nothing shifts when the data
// lands. They fade in only after 200ms (.late), so a fast page never flashes them. No spinning mark here: the
// mark only plays as the once-a-visit splash (src/ui/splash.tsx), never in front of a screen that is about to land.
export function Skeleton({ header, rows, row = 64, hero, top, className }: { header?: React.ReactNode; rows: number; row?: number; hero?: boolean; top?: number; className?: string }) {
  return (
    <>
      {header}
      <div aria-hidden className={cn("late px-5", className)}>
        {hero && <div className="mt-8 h-[60px] w-48 rounded-control bg-panel" />}
        {hero && <div className="mt-5 h-1.5 rounded-full bg-panel" />}
        <div className={hero ? "mt-8" : top ? undefined : "mt-6"} style={top ? { marginTop: top } : undefined}>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center" style={{ height: row }}>
              <div className="h-9 w-full rounded-control bg-panel" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
