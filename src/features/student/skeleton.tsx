import { Skeleton as Base } from "@/ui/skeleton";
import { Header } from "./header";

// The student screens' skeleton: the shared one under the student header. `pills` holds the place of the Upcoming/Mine style
// tabs, and `top` the space the real list leaves above its first row, so the rows land where they will be once the data does.
// `cards` is the desktop's three-across shift cards, drawn instead of the phone's rows from 900px up.
export function Skeleton({ title, rows, row, hero, pills, top, cards }: { title: string; rows: number; row?: number; hero?: boolean; pills?: boolean; top?: number; cards?: boolean }) {
  return (
    <>
      <div className={cards ? "min-[900px]:hidden" : undefined}>
        <Base
          header={
            <>
              <Header title={title} />
              {pills && <Pills />}
            </>
          }
          rows={rows}
          row={row}
          hero={hero}
          top={top}
        />
      </div>
      {cards && (
        <div className="max-[899px]:hidden">
          <Header title={title} />
          {pills && <Pills />}
          <div aria-hidden className="late px-5">
            {[0, 1].map((d) => (
              <div key={d}>
                <div className="pt-6 pb-3">
                  <div className="h-6 w-24 rounded-control bg-panel" />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {Array.from({ length: d ? 3 : 1 }, (_, i) => (
                    <div key={i} className="h-[122px] rounded-sheet bg-panel" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Pills() {
  return (
    <div className="late flex gap-1 px-4 pt-3 pb-1 min-[900px]:px-5">
      <div className="h-11 w-[110px] rounded-full bg-panel min-[900px]:h-9" />
      <div className="h-11 w-[70px] rounded-full bg-panel min-[900px]:h-9" />
    </div>
  );
}
