"use client";

import { usePick } from "./pick";

export type FrontShift = { id: string; title: string; starts_at: string; open_spots: number };

const day = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Los_Angeles" });
const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });

// Real upcoming shifts, titles and open spots only. Tapping one focuses the email field and carries the shift through sign-in.
export function NextUp({ shifts }: { shifts: FrontShift[] }) {
  const { shiftId, set } = usePick();
  if (!shifts.length) return null;
  return (
    <section aria-labelledby="next-up">
      <h2 id="next-up" className="mb-1 text-xs font-medium text-ink-3">
        Next up
      </h2>
      <ul>
        {shifts.map((s) => {
          const at = new Date(s.starts_at);
          return (
            <li key={s.id} className="border-b border-line last:border-b-0">
              <button
                type="button"
                aria-pressed={shiftId === s.id}
                onClick={() => {
                  set(s.id);
                  document.getElementById("signin-email")?.focus();
                }}
                className="flex min-h-11 w-full items-center justify-between gap-4 text-left"
              >
                <span className="truncate text-ink">{s.title}</span>
                <span className="num shrink-0 text-ink-2">
                  {`${day.format(at)} ${time.format(at).replace(/ [AP]M$/, "")} · ${s.open_spots} open`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
