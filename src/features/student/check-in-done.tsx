import Link from "next/link";
import { Tick } from "@/ui/tick";
import { hours } from "@/lib/time";

// Scanning the kiosk code lands here; scanning again checks out (?out=1).
export function CheckInDone({ title, time, out, total, goal }: { title: string; time: string; out: boolean; total: number; goal: number }) {
  return (
    <div className="student flex h-dvh flex-col justify-end bg-accent px-6 pb-[calc(env(safe-area-inset-bottom)+128px)] pt-[env(safe-area-inset-top)] text-white">
      <div className="rise grid size-[72px] place-items-center rounded-full border-2 border-white">
        <Tick size={34} stroke={1.6} />
      </div>
      <h1 className="display mt-7 text-[30px] leading-9">{out ? "Checked out" : "Checked in"}</h1>
      <p className="num mt-2 text-[17px] opacity-85">{out ? "1 h 28 m logged" : `${title} · ${time}`}</p>
      {out && <p className="num mt-8 text-[15px] opacity-85">{hours(total)} / {goal} h</p>}
      <Link
        href="/hours"
        className="absolute inset-x-6 bottom-[calc(env(safe-area-inset-bottom)+32px)] grid h-[52px] place-items-center rounded-sheet bg-white font-medium text-accent"
      >
        Done
      </Link>
    </div>
  );
}
