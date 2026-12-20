"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Minus, Plus } from "lucide-react";
import type { SettingsUsage } from "@/db/settings";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import { Switch } from "@/ui/switch";
import { Segmented, ViewHeader } from "@/features/teacher/header";
import { InviteSection } from "@/features/join/invite-section";
import type { JoinLink, PendingMember, SchoolProfile } from "@/db/types";
import { formatValue } from "./format";
import { OFF_NOTE, SETTINGS, featureKey, isFeatureOn, type FeatureId, type Json, type SettingEntry } from "./registry";
import { ReplayTour } from "@/features/onboarding/replay-tour";
import { KioskPinSection } from "./kiosk-pin-section";
import { SchoolSection } from "./school-section";
import { useSetting, useWriter } from "./use-flags";

const SECTIONS = ["Features", "Hours", "Texts", "Canvas"] as const;
const UNUSED: { usage: keyof SettingsUsage; feature: FeatureId; why: string }[] = [
  { usage: "waitlist", feature: "waitlist", why: "Nobody waitlisted" },
  { usage: "recurring", feature: "recurring", why: "No repeating shifts" },
  { usage: "hour_requests", feature: "hour_requests", why: "No hours requested" },
];

type Dir = -1 | 1;
type RowApi = { flip: () => void; step: (dir: Dir, repeat: boolean) => void };

const clean = (n: number) => Math.round(n * 1000) / 1000;

// The value a number, time or select row moves to, or undefined when it is already at the end.
function nextValue(e: SettingEntry, value: Json, dir: Dir): Json | undefined {
  const c = e.control;
  if (c.type === "number") {
    const cur = Number(value);
    const next = clean(Math.min(c.max, Math.max(c.min, cur + dir * c.step)));
    return next === cur ? undefined : next;
  }
  if (c.type === "time") {
    const cur = Number(value);
    const next = Math.min(c.max, Math.max(c.min, cur + dir));
    return next === cur ? undefined : next;
  }
  if (c.type === "select") {
    const i = c.options.findIndex((o) => o.value === value);
    const next = c.options[Math.min(c.options.length - 1, Math.max(0, i + dir))];
    return next && next.value !== value ? next.value : undefined;
  }
  return undefined;
}

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const readHash = () => {
  try {
    return decodeURIComponent(window.location.hash.replace(/^#/, ""));
  } catch {
    return "";
  }
};

function Stepper({ entry, value, onStep }: { entry: SettingEntry; value: Json; onStep: (dir: Dir) => void }) {
  const btn = "grid size-11 place-items-center rounded-control text-ink-2 hover:bg-panel hover:text-ink disabled:pointer-events-none disabled:opacity-40 min-[900px]:size-6";
  const shown = entry.control.type === "number" ? clean(Number(value)) : value;
  return (
    <div className="flex items-center gap-1">
      <button aria-label={`Decrease ${entry.label}`} disabled={nextValue(entry, value, -1) === undefined} onClick={() => onStep(-1)} className={btn}>
        <Minus size={14} strokeWidth={1.5} />
      </button>
      <span className="min-w-16 text-center text-[15px] text-ink tabular-nums min-[900px]:text-[13px]">{formatValue(entry.id, shown)}</span>
      <button aria-label={`Increase ${entry.label}`} disabled={nextValue(entry, value, 1) === undefined} onClick={() => onStep(1)} className={btn}>
        <Plus size={14} strokeWidth={1.5} />
      </button>
    </div>
  );
}

function Row({
  entry,
  lit,
  register,
}: {
  entry: SettingEntry;
  lit: boolean;
  register: (id: string, api: RowApi | null) => void;
}) {
  const { set } = useWriter();
  const value = useSetting(entry.id);
  const gate = useSetting(entry.dependsOn ? featureKey(entry.dependsOn) : entry.id);
  const dimmed = !!entry.dependsOn && !isFeatureOn(gate);
  const c = entry.control;

  const step = useCallback(
    (dir: Dir) => {
      const next = nextValue(entry, value, dir);
      if (next !== undefined) void set(entry.id, next);
    },
    [entry, value, set],
  );

  useEffect(() => {
    register(entry.id, {
      flip: () => {
        if (c.type === "toggle") void set(entry.id, value !== true);
      },
      step: (dir, repeat) => {
        if (c.type === "select" && repeat) return;
        step(dir);
      },
    });
    return () => register(entry.id, null);
  });

  return (
    <div
      id={entry.id}
      data-setting-row={entry.id}
      data-section={entry.section}
      tabIndex={0}
      className={cn(
        "flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-control px-2 py-0.5 text-[15px] min-[900px]:min-h-9 min-[900px]:text-[13px] transition-colors hover:bg-panel focus:bg-panel",
        dimmed ? "text-ink-3" : "text-ink",
        lit && "bg-wash hover:bg-wash focus:bg-wash",
      )}
    >
      <span className={c.type === "select" ? "shrink-0" : "min-w-0"}>
        {entry.label}
        {dimmed && entry.dependsOn && <span className="ml-2 text-[12px] text-ink-3">{OFF_NOTE[entry.dependsOn]}</span>}
      </span>
      <div className="ml-auto shrink-0">
        {c.type === "toggle" && <Switch checked={value === true} onChange={(v) => void set(entry.id, v)} label={entry.label} />}
        {(c.type === "number" || c.type === "time") && <Stepper entry={entry} value={value} onStep={step} />}
        {c.type === "select" && (
          <Segmented items={c.options.map((o) => ({ id: o.value, label: o.label }))} value={String(value)} onChange={(v) => void set(entry.id, v)} />
        )}
        {c.type === "readonly" && <span className="text-ink-2">{formatValue(entry.id, value)}</span>}
      </div>
    </div>
  );
}

function Unused({ usage }: { usage: SettingsUsage }) {
  const { many } = useWriter();
  const values: Record<FeatureId, Json> = {
    waitlist: useSetting(featureKey("waitlist")),
    recurring: useSetting(featureKey("recurring")),
    hour_requests: useSetting(featureKey("hour_requests")),
  } as Record<FeatureId, Json>;
  // A term with no shift yet has used nothing, so nothing is called unused until the first shift exists.
  const unused = usage.shifts ? UNUSED.filter((u) => usage[u.usage] === 0 && isFeatureOn(values[u.feature])) : [];
  if (!unused.length) return null;
  const label = (f: FeatureId) => SETTINGS.find((s) => s.id === featureKey(f))?.label ?? f;
  const hide = () => {
    const changes: [string, Json][] = unused.map((u) => [featureKey(u.feature), false]);
    void many(changes, `Hid ${unused.map((u) => label(u.feature)).join(", ")}`);
  };
  return (
    <section className="mb-8">
      <h2 className="mb-1 px-2 text-[13px] text-ink-3 min-[900px]:text-[12px]">Unused this term</h2>
      <div className="divide-y divide-line">
        {unused.map((u) => (
          <div key={u.feature} className="flex min-h-11 items-center px-2 text-[15px] min-[900px]:min-h-9 min-[900px]:text-[13px]">
            <span className="min-w-0 flex-1">{label(u.feature)}</span>
            <span className="ml-3 shrink-0 text-[12px] text-ink-3">{u.why}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 px-2">
        <Button variant="outline" size="row" onClick={hide}>
          Hide these
        </Button>
      </div>
    </section>
  );
}

type Props = { usage: SettingsUsage; links: JoinLink[]; pending: PendingMember[]; school: SchoolProfile | null; pinSet?: boolean; canvas?: React.ReactNode };

export function SettingsView({ usage, links, pending, school, pinSet, canvas }: Props) {
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const [lit, setLit] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const apis = useRef(new Map<string, RowApi>());
  const register = useCallback((id: string, api: RowApi | null) => {
    if (api) apis.current.set(id, api);
    else apis.current.delete(id);
  }, []);

  useEffect(() => {
    if (!hash) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const raf = requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>(`[data-setting-row="${CSS.escape(hash)}"]`);
      if (!row) return;
      row.scrollIntoView({ block: "center" });
      row.focus({ preventScroll: true });
      setLit(hash);
      t = setTimeout(() => setLit(null), 1200);
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [hash]);

  const groups = SECTIONS.map((section) => ({
    section,
    rows: SETTINGS.filter((e) => e.section === section && !e.hidden),
  })).filter((g) => g.rows.length);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const t = e.target as HTMLElement;
    if (t.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']")) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.nativeEvent.isComposing) return;
    const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[data-setting-row]"));
    const cur = t.closest<HTMLElement>("[data-setting-row]");
    const i = cur ? rows.indexOf(cur) : -1;
    if (i < 0 || !cur) return;
    const api = apis.current.get(cur.dataset.settingRow ?? "");
    const go = (n: number) => {
      const row = rows[Math.min(rows.length - 1, Math.max(0, n))];
      if (row && row !== cur) row.focus();
    };
    const jump = (dir: Dir) => {
      const secs = [...new Set(rows.map((r) => r.dataset.section))];
      const next = secs[secs.indexOf(cur.dataset.section) + dir];
      const row = rows.find((r) => r.dataset.section === next);
      if (row) row.focus();
    };
    switch (e.code) {
      case "KeyW":
      case "ArrowUp":
        go(i - 1);
        break;
      case "KeyS":
      case "ArrowDown":
        go(i + 1);
        break;
      case "KeyQ":
        jump(-1);
        break;
      case "KeyE":
        jump(1);
        break;
      case "Space":
        // Only on the row itself: on a focused control, Space already activates it.
        if (t !== cur) return;
        if (!e.repeat) api?.flip();
        break;
      case "KeyA":
      case "ArrowLeft":
        api?.step(-1, e.repeat);
        break;
      case "KeyD":
      case "ArrowRight":
        api?.step(1, e.repeat);
        break;
      case "KeyR":
        cur.querySelector<HTMLElement>("button, [role='switch']")?.focus();
        break;
      default:
        return;
    }
    e.preventDefault();
  }

  return (
    <>
      <ViewHeader crumbs={["Settings"]} />
      {/* On a phone the title has no rule under it, so one appears once the rows scroll beneath it. */}
      <div
        onKeyDown={onKeyDown}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
        className={cn("min-h-0 flex-1 overflow-y-auto border-t border-transparent transition-colors min-[900px]:border-t-0", scrolled && "border-line")}
      >
        {/* Below 900px the column starts on the title's left edge instead of centering away from it. */}
        <div className="mx-auto w-full max-w-[640px] px-4 pt-12 pb-24 max-[899px]:mx-0 max-[899px]:px-3 max-[899px]:pt-4">
          {school && <SchoolSection school={school} lit={lit === "school.timezone"} />}
          <InviteSection links={links} pending={pending} />
          {pinSet && <KioskPinSection />}
          <Unused usage={usage} />
          {groups.map((g) => (
            <section key={g.section} className="mb-8">
              <h2 className="mb-1 px-2 text-[13px] text-ink-3 min-[900px]:text-[12px]">{g.section}</h2>
              <div className="divide-y divide-line">
                {g.section === "Canvas" && canvas}
                {g.rows.map((e) => (
                  <Row key={e.id} entry={e} lit={lit === e.id} register={register} />
                ))}
              </div>
            </section>
          ))}
          <ReplayTour />
        </div>
      </div>
    </>
  );
}
