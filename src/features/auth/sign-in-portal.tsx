// The right half of the sign-in page: three real pieces of the product drawn from a fictional fixture, so the page is not empty. Decoration only, hidden from assistive tech and from phones.
const shifts = [
  { name: "Afterschool Help", when: "Tue 3:00 to 5:00", filled: 4, cap: 6 },
  { name: "Library Desk", when: "Wed 12:30 to 1:15", filled: 2, cap: 2 },
  { name: "Spirit Week Setup", when: "Thu 3:00 to 4:30", filled: 5, cap: 8 },
];

export function SignInPortal() {
  return (
    <aside aria-hidden className="relative hidden items-center justify-center overflow-hidden border-l border-line bg-panel lg:flex">
      <div className="flex w-full max-w-[460px] flex-col gap-4 px-8">
        <div className="rounded-sheet bg-bg p-2 shadow-[0_1px_2px_oklch(0.22_0.01_285/0.06),0_12px_32px_-12px_oklch(0.22_0.01_285/0.12)]">
          {shifts.map((s, i) => (
            <div key={s.name} className={`flex h-14 items-center gap-3 rounded-menu px-3 ${i === 0 ? "bg-wash" : ""}`}>
              <span className={`size-2 rounded-full ${s.filled === s.cap ? "bg-warn" : "bg-ok"}`} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-medium">{s.name}</span>
                <span className="num text-[12px] text-ink-2">{s.when}</span>
              </div>
              <span className="num text-[13px] text-ink-2">
                {s.filled} of {s.cap}
              </span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[1.4fr_1fr] gap-4">
          <div className="flex flex-col justify-between gap-6 rounded-sheet bg-bg p-5 shadow-[0_1px_2px_oklch(0.22_0.01_285/0.06),0_12px_32px_-12px_oklch(0.22_0.01_285/0.12)]">
            <span className="text-[12px] text-ink-2">Scan to check in</span>
            <span className="num mb-3 text-[40px] leading-none font-semibold tracking-[0.12em]">4729</span>
          </div>
          <div className="flex flex-col justify-between gap-6 rounded-sheet bg-bg p-5 shadow-[0_1px_2px_oklch(0.22_0.01_285/0.06),0_12px_32px_-12px_oklch(0.22_0.01_285/0.12)]">
            <span className="text-[12px] text-ink-2">Hours</span>
            <div className="flex flex-col gap-2">
              <span className="num text-[40px] leading-none font-semibold">18.5</span>
              <span className="h-1 overflow-hidden rounded-full bg-line">
                <span className="block h-full w-[62%] rounded-full bg-accent" />
              </span>
            </div>
          </div>
        </div>
        <p className="pt-4 text-[15px] text-ink-2">Sign-ups, check-in and hours for your school.</p>
      </div>
    </aside>
  );
}
