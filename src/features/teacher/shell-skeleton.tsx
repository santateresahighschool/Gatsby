import { Mark } from "@/ui/wordmark";

// The console frame while its data streams in: the same sidebar, club name and main panel as TeacherShell,
// so the real shell lands in place instead of pushing anything around. Only the rows are placeholders.
export function ShellSkeleton({ clubName }: { clubName: string }) {
  return (
    <div aria-hidden className="teacher flex h-dvh flex-col bg-panel text-ink min-[900px]:flex-row">
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-56 shrink-0 flex-col px-2 pt-2 pb-2 min-[900px]:flex">
          <div className="flex h-9 items-center gap-2 px-2 text-[13px] font-semibold">
            <span className="flex w-[15px] shrink-0 justify-center">
              <Mark className="h-[10px]" />
            </span>
            <span className="truncate">{clubName}</span>
          </div>
          <div className="late mt-3 flex flex-col gap-0.5">
            {[64, 72, 68, 76, 72, 56].map((w, i) => (
              <div key={i} className="flex h-7 items-center gap-2 px-2">
                <div className="size-[15px] rounded-[4px] bg-black/[0.05]" />
                <div className="h-2.5 rounded-full bg-black/[0.05]" style={{ width: w }} />
              </div>
            ))}
          </div>
        </aside>
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-bg max-[899px]:pt-[env(safe-area-inset-top)] min-[900px]:my-2 min-[900px]:mr-2 min-[900px]:rounded-menu min-[900px]:border min-[900px]:border-line" />
      </div>
      <div className="h-14 shrink-0 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] box-content min-[900px]:hidden" />
    </div>
  );
}
