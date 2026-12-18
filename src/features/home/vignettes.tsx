// Small built illustrations for the front page's feature cards (ADR 0036). Made-up people, fixed 300 by 196 stages,
// motion from vignettes.module.css. Each one is aria-hidden because its card caption says the same thing in words.
import { encode } from "uqr";
import { cn } from "@/lib/cn";
import s from "./vignettes.module.css";

const sheet = "absolute rounded-[10px] border border-line bg-bg shadow-[0_1px_2px_oklch(0.2_0.01_285/0.06),0_8px_24px_-12px_oklch(0.2_0.01_285/0.18)]";

function Stage({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden className={cn(s.stage, "text-[12px] leading-4 tabular-nums select-none")}>
      {children}
    </div>
  );
}

function Qr({ size }: { size: number }) {
  const { data } = encode("https://ourgatsby.com", { border: 0 });
  const n = data.length;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges">
      {data.flatMap((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="currentColor" /> : null)))}
    </svg>
  );
}

export function DoorVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "top-2 left-6 flex h-[180px] w-[150px] flex-col items-center px-3 pt-3")}>
        <span className="font-medium">Library tutoring</span>
        <span className="relative mt-0.5 h-4 w-full text-center text-ink-2">
          <span className={cn(s.countOld, "absolute inset-0")}>4 checked in</span>
          <span className={cn(s.countNew, "absolute inset-0")}>5 checked in</span>
        </span>
        <span className="mt-3 text-ink">
          <Qr size={100} />
        </span>
      </div>
      <div className={cn(s.phone, sheet, "top-12 left-[172px] flex h-[136px] w-[82px] flex-col items-center rounded-[16px] border-[3px] border-ink/85 p-1.5")}>
        <span className="mt-1 h-1 w-6 rounded-full bg-ink/15" />
        <div className={cn(s.toast, "mt-6 flex flex-col items-center gap-1.5 text-center")}>
          <span className="grid size-7 place-items-center rounded-full bg-ok text-bg">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
          </span>
          <span className="leading-[14px] font-medium">Maya, you&apos;re in</span>
        </div>
      </div>
    </Stage>
  );
}

const SESSIONS = [
  ["Library tutoring", "Tue", "1.5"],
  ["Spirit week setup", "Thu", "1.5"],
  ["Campus cleanup", "Sat", "1.5"],
];

export function HoursVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-x-6 top-2 bottom-2 px-4 py-3.5")}>
        <div className="flex items-baseline justify-between">
          <span className="text-[26px] leading-7 font-semibold tracking-[-0.02em]">
            11.5<span className="ml-1 text-[13px] font-medium text-ink-2">hours</span>
          </span>
          <span className="text-ink-2">Goal 15</span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
          <div className={cn(s.bar, "h-full w-full rounded-full bg-accent")} />
        </div>
        <ul className="mt-3 flex flex-col">
          {SESSIONS.map(([what, day, h], i) => (
            <li key={what} className={cn(s.session, "flex justify-between border-t border-line py-[5px]")} style={{ animationDelay: `${i * 0.95}s` }}>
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

const QUEUE = [
  { name: "Ethan Tran", when: "Tue 3:00–5:00", h: "2.0", present: true },
  { name: "Chloe Kim", when: "Tue 3:00–4:30", h: "1.5", present: false },
  { name: "Leo Castillo", when: "Wed 7:30–8:15", h: "0.75", present: true },
];

export function ReviewVignette() {
  return (
    <Stage>
      <div className="absolute inset-x-[42px] top-[38px]">
        {QUEUE.map((c) => (
          <div key={c.name} className={cn(s.card, !c.present && s.left, sheet, "inset-x-0 top-0 h-[104px] px-4 py-3.5")}>
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-full bg-panel text-[11px] font-semibold text-ink-2">
                {c.name
                  .split(" ")
                  .map((w) => w[0])
                  .join("")}
              </span>
              <span className="flex flex-col">
                <span className="text-[13px] font-medium">{c.name}</span>
                <span className="text-ink-2">{c.when}</span>
              </span>
            </div>
            <div className="mt-3.5 flex items-center justify-between">
              <span className="text-[13px] font-medium">{c.h} hours</span>
              <span className={cn(s.stamp, "rounded-full px-2 py-0.5 text-[11px] font-semibold", c.present ? "bg-ok/12 text-ok" : "bg-bad/10 text-bad")}>{c.present ? "Present" : "Absent"}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-1 flex justify-between px-6 text-[11px] text-ink-3">
        <span>A absent</span>
        <span>D present</span>
      </div>
    </Stage>
  );
}

// Canvas's mark, drawn small and labeled, so the grades card says where the grade goes.
export function CanvasLogo({ className }: { className?: string }) {
  const dots = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-semibold text-[#d64027]", className)}>
      <svg viewBox="-12 -12 24 24" width="16" height="16" fill="currentColor">
        {dots.map((a) => (
          <circle key={a} cx={Math.cos(a) * 9.5} cy={Math.sin(a) * 9.5} r={1.9} />
        ))}
        {dots.map((a) => (
          <rect key={`b${a}`} x={4} y={-1.3} width={3} height={2.6} rx={1.3} transform={`rotate(${(a * 180) / Math.PI + 22.5})`} />
        ))}
      </svg>
      Canvas
    </span>
  );
}

const GRADES = [
  ["Ava Moreno", "14.0", "19"],
  ["Ethan Tran", "11.5", "17"],
  ["Maya Patel", "10.0", ""],
];

export function GradesVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-x-4 top-2 bottom-2 px-4 py-3")}>
        <div className="flex items-center justify-between">
          <span className="font-medium">Hours grade</span>
          <CanvasLogo />
        </div>
        <div className="mt-2.5 grid grid-cols-[1fr_52px_52px] text-ink-3">
          <span className="py-1">Student</span>
          <span className="py-1 text-right">Hours</span>
          <span className="py-1 text-right">Points</span>
        </div>
        {GRADES.map(([name, h, pts]) => (
          <div key={name} className="grid grid-cols-[1fr_52px_52px] items-center border-t border-line">
            <span className="py-[7px]">{name}</span>
            <span className="py-[7px] text-right text-ink-2">{h}</span>
            {pts ? (
              <span className="py-[7px] text-right font-medium">{pts}</span>
            ) : (
              <span className="relative py-[7px] text-right font-medium">
                <span className={cn(s.focus, "absolute inset-y-[3px] right-[-6px] left-2 rounded-[5px] ring-2 ring-accent")} />
                <span className={cn(s.typed, "relative inline-block")}>16</span>
                <svg className={cn(s.cursor, "absolute top-[14px] right-[-14px] drop-shadow-[0_1px_1px_oklch(0.2_0.01_285/0.3)]")} viewBox="0 0 16 20" width="14" height="18">
                  <path d="M1 1v15l4-3.6 2.6 6 2.6-1.1-2.6-5.9h5.4z" fill="var(--ink)" stroke="white" strokeWidth="1.2" strokeLinejoin="round" />
                </svg>
              </span>
            )}
          </div>
        ))}
      </div>
    </Stage>
  );
}

const DAYS = ["M", "T", "W", "T", "F"];

export function ScheduleVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-x-4 top-2 bottom-2 px-3 py-3")}>
        <div className="flex items-center justify-between px-1">
          <span className="font-medium">March</span>
          <span className="text-ink-3">Repeats weekly</span>
        </div>
        <div className="mt-2 grid grid-cols-5 gap-1 text-center text-[11px] text-ink-3">
          {DAYS.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-5 gap-1">
          {Array.from({ length: 20 }, (_, i) => {
            const week = Math.floor(i / 5);
            const day = i % 5;
            const shift = day === 1 ? "3:00" : day === 3 ? "7:30" : null;
            return (
              <div key={i} className="relative h-[30px] rounded-[5px] bg-panel p-[3px]">
                <span className="absolute top-[2px] left-[4px] text-[9px] leading-3 text-ink-3">{week * 7 + day + 2}</span>
                {shift && (
                  <span className={cn(s.chip, "absolute inset-x-[3px] bottom-[3px] rounded-[3px] bg-accent px-1 text-left text-[10px] leading-[13px] font-medium text-bg")} style={{ animationDelay: `${week * 0.45 + (day === 3 ? 0.2 : 0)}s` }}>
                    {shift}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Stage>
  );
}

const SHIFTS = [
  { title: "Concessions", when: "Fri 5:00–7:30", left: "2 of 6" },
  { title: "Library tutoring", when: "Tue 3:00–4:30", left: null },
  { title: "Campus cleanup", when: "Sat 9:00–11:00", left: "Waitlist" },
];

export function SignupsVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-x-6 top-2 bottom-2 px-4 py-1.5")}>
        {SHIFTS.map((x, i) => (
          <div key={x.title} className={cn("flex items-center justify-between py-[11px]", i > 0 && "border-t border-line")}>
            <span className="flex flex-col">
              <span className="text-[13px] font-medium">{x.title}</span>
              <span className="text-ink-2">
                {x.when}
                {x.left === null && (
                  <span className="relative ml-1.5 inline-block w-[40px]">
                    <span className={cn(s.before, "absolute left-0")}>5 of 6</span>
                    <span className={cn(s.after, "absolute left-0")}>Full</span>
                    &nbsp;
                  </span>
                )}
                {x.left && <span className="ml-1.5">{x.left}</span>}
              </span>
            </span>
            {x.left === null ? (
              <span className={cn(s.tap, "relative grid h-7 w-[78px] place-items-center")}>
                <span className={cn(s.before, "absolute inset-0 grid place-items-center rounded-full bg-ink text-[11px] font-medium text-bg")}>Sign up</span>
                <span className={cn(s.after, "absolute inset-0 grid place-items-center rounded-full bg-ok/12 text-[11px] font-medium text-ok")}>Signed up</span>
              </span>
            ) : (
              <span className="grid h-7 w-[78px] place-items-center rounded-full bg-black/[0.05] text-[11px] font-medium text-ink-2">{x.left === "Waitlist" ? "Join" : "Sign up"}</span>
            )}
          </div>
        ))}
      </div>
    </Stage>
  );
}
