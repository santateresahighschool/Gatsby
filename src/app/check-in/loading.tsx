import { ScanLine } from "lucide-react";
import { MarkLoader } from "@/ui/mark-loader";

// The scan lands here before the three queries behind the result come back, so the screen answers at once in the same
// layout as CheckInDone, and the result takes this place without a jump.
export default function Loading() {
  return (
    <div className="student flex h-dvh flex-col bg-bg px-6 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+32px)] text-ink">
      <div className="mx-auto flex w-full max-w-[382px] flex-1 flex-col justify-center pb-[12dvh]">
        <div className="grid size-[72px] place-items-center rounded-full border-2 border-line text-ink-3">
          <ScanLine size={30} strokeWidth={1.5} />
        </div>
        <h1 className="display mt-8 text-[28px] leading-9">Checking you in</h1>
        <MarkLoader size={20} label="Checking you in" className="mt-4" />
      </div>
    </div>
  );
}
