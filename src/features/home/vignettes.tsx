// Small built illustrations for the front page's feature sections (ADR 0051). Made-up people on a fixed stage, one motion at a time (vignettes.module.css).
import { cn } from "@/lib/cn";
import { FakeQr, sheet, Stage } from "./vignette-parts";
import s from "./vignettes.module.css";

const SHIFTS = [
  { title: "Concessions", when: "Fri 5:00–7:30", left: "2 of 6" },
  { title: "Library tutoring", when: "Tue 3:00–4:30", left: null },
  { title: "Campus cleanup", when: "Sat 9:00–11:00", left: "Waitlist" },
];

export function SignupsVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "inset-3 flex flex-col justify-center px-5")}>
        {SHIFTS.map((x, i) => (
          <div key={x.title} className={cn("flex items-center justify-between py-2", i > 0 && "border-t border-line")}>
            <span className="flex flex-col">
              <span className="text-[13px] font-medium">{x.title}</span>
              <span className="text-ink-2">
                {x.when}
                {x.left === null ? (
                  <span className="relative ml-1.5 inline-block w-[40px]">
                    <span className={cn(s.before, "absolute left-0")}>5 of 6</span>
                    <span className={cn(s.after, "absolute left-0")}>Full</span>
                    &nbsp;
                  </span>
                ) : (
                  <span className="ml-1.5">{x.left}</span>
                )}
              </span>
            </span>
            {x.left === null ? (
              <span className="relative grid h-7 w-[78px] place-items-center">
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

export function TextsVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "top-3 left-[70px] flex h-[172px] w-[160px] flex-col rounded-[20px] border-[3px] border-ink/85 px-3 pt-2")}>
        <span className="mx-auto h-1 w-8 rounded-full bg-ink/15" />
        <span className="mt-3 text-center text-[11px] text-ink-3">Gatsby</span>
        <span className="mt-2 max-w-[116px] rounded-[12px] bg-panel px-3 py-1.5 leading-[15px] text-ink-2">Library tutoring today, 3:00 in the library.</span>
        <span className={cn(s.bubble, "mt-2 max-w-[124px] rounded-[12px] bg-ink px-3 py-1.5 leading-[15px] text-bg")}>Concessions tomorrow, 5:00 in the gym lobby.</span>
      </div>
    </Stage>
  );
}

export function DoorVignette() {
  return (
    <Stage>
      <div className={cn(sheet, "top-3 left-[23px] flex h-[172px] w-[150px] flex-col items-center justify-center gap-3")}>
        <span className="flex flex-col items-center">
          <span className="font-medium">Library tutoring</span>
          <span className="relative h-4 w-full text-center text-ink-2">
            <span className={cn(s.countOld, "absolute inset-0")}>4 checked in</span>
            <span className={cn(s.countNew, "absolute inset-0")}>5 checked in</span>
          </span>
        </span>
        <span className="grid size-[96px] place-items-center rounded-[8px] border border-line bg-bg text-ink">
          <FakeQr size={80} />
        </span>
      </div>
      <div className={cn(s.phone, sheet, "top-[30px] left-[195px] flex h-[136px] w-[82px] flex-col items-center rounded-[16px] border-[3px] border-ink/85 p-1.5")}>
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
  ["Ethan Tran", "Tue 3:00–5:00"],
  ["Chloe Kim", "Tue 3:00–4:30"],
  ["Leo Castillo", "Wed 7:30–8:15"],
];

export function ReviewVignette() {
  return (
    <Stage>
      <div className={cn(s.loop, sheet, "inset-3 flex flex-col justify-center px-5")}>
        {SESSIONS.map(([name, when]) => (
          <div key={name} className="flex items-center justify-between border-b border-line py-1">
            <span className="flex flex-col">
              <span className="text-[13px] font-medium">{name}</span>
              <span className="text-ink-2">{when}</span>
            </span>
            <span className="relative h-5 w-[72px]">
              <span className="absolute inset-0 grid place-items-center rounded-full bg-black/[0.05] text-[11px] font-medium text-ink-2">Scanned</span>
              <span className={cn(s.clean, "absolute inset-0 rounded-full bg-bg")}>
                <span className="grid h-full place-items-center rounded-full bg-ok/12 text-[11px] font-medium text-ok">Present</span>
              </span>
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-1">
          <span className="flex flex-col">
            <span className="text-[13px] font-medium">Noah Bui</span>
            <span className="text-ink-2">Tue 3:00, no check-out</span>
          </span>
          <span className="grid h-5 w-[72px] place-items-center rounded-full bg-bad/10 text-[11px] font-medium text-bad">Review</span>
        </div>
      </div>
    </Stage>
  );
}
