import { Skeleton as Base } from "@/ui/skeleton";
import { Header } from "./header";

// The student screens' skeleton: the shared one under the student header. `pills` holds the place of the Upcoming/Mine style
// tabs, and `top` the space the real list leaves above its first row, so the rows land where they will be once the data does.
export function Skeleton({ title, rows, row, hero, pills, top }: { title: string; rows: number; row?: number; hero?: boolean; pills?: boolean; top?: number }) {
  return (
    <Base
      header={
        <>
          <Header title={title} />
          {pills && (
            <div className="late flex gap-1 px-4 pt-3 pb-1">
              <div className="h-11 w-[110px] rounded-full bg-panel" />
              <div className="h-11 w-[70px] rounded-full bg-panel" />
            </div>
          )}
        </>
      }
      rows={rows}
      row={row}
      hero={hero}
      top={top}
    />
  );
}
