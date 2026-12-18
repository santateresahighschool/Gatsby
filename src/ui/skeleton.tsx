import { cn } from "@/lib/cn";
import { PageLoader } from "./mark-loader";

// Panel blocks at the real view's row height under its real header, so nothing shifts when the data
// lands. They fade in only after 200ms (.late), so a fast page never flashes them.
export function Skeleton({ header, rows, row = 64, hero, top, className }: { header?: React.ReactNode; rows: number; row?: number; hero?: boolean; top?: number; className?: string }) {
  return (
    <>
      {header}
      <PageLoader />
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
