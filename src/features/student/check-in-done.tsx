import Link from "next/link";
import { Tick } from "@/ui/tick";
import { fmtHours } from "./fmt";

// Scanning the kiosk code lands here; scanning again checks out (?out=1).
export function CheckInDone({ title, time, out, total, goal }: { title: string; time: string; out: boolean; total: number; goal: number }) {
  return (
    <div className="student relative flex h-dvh flex-col bg-accent px-6 pt-[env(safe-area-inset-top)] text-white">
      <div className="flex flex-1 flex-col justify-center pb-[20dvh]">
        <div className="rise grid size-[72px] place-items-center rounded-full border-2 border-white">
          <Tick size={34} stroke={1.6} />
        </div>
        <h1 className="display mt-7 text-[28px] leading-9">{out ? "Checked out" : "Checked in"}</h1>
        {!out && <p className="num mt-2 opacity-85">{title} · {time}</p>}
        <p className="num mt-2 text-[20px] font-semibold">{fmtHours(total)} of {goal} h</p>
      </div>
      <Link
        href="/hours"
        className="absolute inset-x-6 bottom-[calc(env(safe-area-inset-bottom)+32px)] grid h-[52px] place-items-center rounded-sheet bg-white font-medium text-accent"
      >
        Done
      </Link>
    </div>
  );
}
