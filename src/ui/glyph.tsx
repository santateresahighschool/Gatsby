// A shape, not a color pill, so a column of states reads at a glance and in grayscale.
export type GlyphState = "open" | "filling" | "full" | "waitlist" | "live" | "done" | "review" | "absent" | "mine";

const COLOR: Record<GlyphState, string> = {
  open: "var(--ink-3)",
  filling: "var(--ink-3)",
  full: "var(--ink-2)",
  waitlist: "var(--warn)",
  live: "var(--accent)",
  done: "var(--ok)",
  review: "var(--warn)",
  absent: "var(--bad)",
  mine: "var(--accent)",
};

export function Glyph({ state, size = 14 }: { state: GlyphState; size?: number }) {
  const c = COLOR[state];
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" aria-hidden className="shrink-0">
      {state === "open" && <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />}
      {state === "filling" && (
        <>
          <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />
          <path d="M7 3.5a3.5 3.5 0 0 1 0 7z" fill={c} />
        </>
      )}
      {state === "full" && (
        <>
          <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />
          <circle cx="7" cy="7" r="3" fill={c} />
        </>
      )}
      {state === "waitlist" && <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" strokeDasharray="2.2 2" />}
      {state === "live" && (
        <>
          <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />
          <circle cx="7" cy="7" r="2.6" fill={c} />
        </>
      )}
      {state === "mine" && (
        <>
          <circle cx="7" cy="7" r="6.25" fill={c} />
          <path d="M4.2 7.2l1.9 1.9 3.7-3.9" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {state === "done" && (
        <>
          <circle cx="7" cy="7" r="6.25" fill={c} />
          <path d="M4.2 7.2l1.9 1.9 3.7-3.9" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {state === "review" && (
        <>
          <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />
          <path d="M7 4.2V7l1.8 1.2" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {state === "absent" && (
        <>
          <circle cx="7" cy="7" r="6.25" fill={c} />
          <path d="M4.8 4.8l4.4 4.4M9.2 4.8L4.8 9.2" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
