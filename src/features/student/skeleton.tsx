import { Header } from "./header";

// Panel blocks at real row heights. They fade in only after 200ms, so a fast page never flashes them.
export function Skeleton({ title, rows, row = 64, hero }: { title: string; rows: number; row?: number; hero?: boolean }) {
  return (
    <>
      <Header title={title} />
      <div aria-hidden className="late px-5">
        {hero && <div className="mt-8 h-14 w-48 rounded-control bg-panel" />}
        {hero && <div className="mt-5 h-1.5 rounded-full bg-panel" />}
        <div className={hero ? "mt-8" : "mt-6"}>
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
