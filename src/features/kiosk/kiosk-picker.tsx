import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Shift } from "@/db/types";
import { dayLabel, range } from "@/lib/time";

// What /kiosk shows when no shift is in progress: the QR shifts still ahead, each one tap from its kiosk screen.
export function KioskPicker({ shifts, tz }: { shifts: Pick<Shift, "id" | "title" | "date" | "start" | "end" | "location">[]; tz: string }) {
  return (
    <div className="teacher flex min-h-dvh flex-col bg-bg text-ink">
      <header className="flex h-11 items-center px-3">
        <Link href="/teacher" className="flex h-8 items-center gap-1.5 rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04] max-[899px]:h-11">
          <ArrowLeft size={15} strokeWidth={1.5} />
          Console
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-4 pt-[12dvh] pb-12">
        <h1 className="display text-[22px] font-semibold tracking-[-0.015em]">{shifts.length ? "Open the kiosk for" : "No shifts ahead"}</h1>
        {shifts.length ? (
          <ul className="mt-6 flex flex-col">
            {shifts.map((s) => (
              <li key={s.id} className="border-t border-line first:border-t-0">
                <Link href={`/kiosk/${s.id}`} className="-mx-2 flex min-h-14 flex-col justify-center rounded-control px-2 py-3 hover:bg-black/[0.03] sm:min-h-12">
                  <span className="text-[15px] font-medium">{s.title}</span>
                  <span className="num text-[13px] text-ink-2">
                    {dayLabel(s.date, tz)} · {range(s.start, s.end)} · {s.location}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Link href="/teacher/calendar" className="mt-2 flex h-11 items-center text-[15px] text-accent underline-offset-2 hover:underline">
            Create a shift
          </Link>
        )}
      </main>
    </div>
  );
}
