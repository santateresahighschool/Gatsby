// The second half of the front page's vignettes: the student portal, grades, staff duties and the free promise.
import Image from "next/image";
import { cn } from "@/lib/cn";
import { sheet, Stage } from "./vignette-parts";
import s from "./vignettes.module.css";

// Canvas by Instructure's own logo, used with Instructure's permission.
export function CanvasLogo({ height = 20, className }: { height?: number; className?: string }) {
  return <Image src="/home/logos/canvas.png" alt="Canvas by Instructure" width={Math.round(height * 3.41)} height={height} className={cn("w-auto", className)} style={{ height }} />;
}

const SESSIONS = [
  ["Library tutoring", "Tue", "1.5"],
  ["Spirit week setup", "Thu", "1.5"],
  ["Campus cleanup", "Sat", "1.5"],
];

// The first of the page's two violet accents: the goal bar.
export function PortalVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-3 flex flex-col justify-center px-5")}>
        <div className="flex items-baseline justify-between">
          <span className="text-[28px] leading-8 font-semibold tracking-[-0.02em]">
            11.5<span className="ml-1 text-[13px] font-medium text-ink-2">hours</span>
          </span>
          <span className="text-ink-2">Goal 15</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
          <div className={cn(s.bar, "h-full w-full rounded-full bg-accent")} />
        </div>
        <ul className="mt-2 flex flex-col">
          {SESSIONS.map(([what, day, h]) => (
            <li key={what} className="flex justify-between border-t border-line py-1">
              <span>
                {what} <span className="text-ink-3">{day}</span>
              </span>
              <span className="text-ok">+{h}</span>
            </li>
          ))}
        </ul>
      </div>
    </Stage>
  );
}

const GRADES = [
  ["Ava Moreno", "14.0", "19"],
  ["Ethan Tran", "11.5", "15"],
  ["Maya Patel", "10.0", "13"],
];

export function GradesVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-3 flex flex-col justify-center px-5")}>
        <div className="flex items-center justify-between">
          <span className="font-medium">Hours grade</span>
          <CanvasLogo height={16} />
        </div>
        <div className="mt-2 grid grid-cols-[1fr_52px_52px] text-ink-3">
          <span className="py-1">Student</span>
          <span className="py-1 text-right">Hours</span>
          <span className="py-1 text-right">Points</span>
        </div>
        {GRADES.map(([name, h, pts], i) => (
          <div key={name} className="grid grid-cols-[1fr_52px_52px] items-center border-t border-line">
            <span className="py-1.5">{name}</span>
            <span className="py-1.5 text-right text-ink-2">{h}</span>
            {i < 2 ? (
              <span className="py-1.5 text-right font-medium">{pts}</span>
            ) : (
              <span className="relative py-1.5 text-right font-medium">
                <span className={cn(s.before, "absolute inset-y-0 right-0 flex items-center text-ink-3")}>—</span>
                <span className={cn(s.after, "absolute inset-y-[3px] right-[-6px] left-2 rounded-[6px] ring-2 ring-ink/70")} />
                <span className={cn(s.after, "relative")}>{pts}</span>
                &nbsp;
              </span>
            )}
          </div>
        ))}
      </div>
    </Stage>
  );
}

export function StaffVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-3 flex flex-col justify-center px-5")}>
        <div className="flex items-center justify-between py-2">
          <span className="flex flex-col">
            <span className="text-[13px] font-medium">Concessions</span>
            <span className="text-ink-2">Fri 5:00–7:30</span>
          </span>
          <span className="grid h-6 w-[88px] place-items-center rounded-full bg-black/[0.05] text-[11px] font-medium text-ink-2">Ms. Alvarez</span>
        </div>
        <div className="flex items-center justify-between border-t border-line py-2">
          <span className="flex flex-col">
            <span className="text-[13px] font-medium">Ticket booth</span>
            <span className="text-ink-2">Sat 6:00–9:00</span>
          </span>
          <span className="relative h-6 w-[88px]">
            <span className={cn(s.before, "absolute inset-0 grid place-items-center rounded-full bg-ink text-[11px] font-medium text-bg")}>Take duty</span>
            <span className={cn(s.after, "absolute inset-0 grid place-items-center rounded-full bg-ok/12 text-[11px] font-medium text-ok")}>Mr. Cruz</span>
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-line py-2">
          <span className="text-[13px] font-medium">Class advisor stipend</span>
          <span className="text-ink-2">10 hours</span>
        </div>
      </div>
    </Stage>
  );
}

export function FreeVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-3 flex flex-col justify-center px-5")}>
        <span className="text-[28px] leading-8 font-semibold tracking-[-0.02em]">$0</span>
        <span className="text-ink-2">for every student</span>
        <div className={cn(s.loop, "mt-4 grid grid-cols-4 gap-2")}>
          {[9, 10, 11, 12].map((g) => (
            <span key={g} className="relative flex flex-col items-center gap-1 rounded-[8px] bg-panel py-2">
              <span className="font-medium">{g}th</span>
              <span className={cn(s.check, "grid size-4 place-items-center rounded-full bg-ok text-bg")}>
                <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              </span>
            </span>
          ))}
        </div>
      </div>
    </Stage>
  );
}
