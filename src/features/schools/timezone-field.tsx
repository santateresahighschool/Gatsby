"use client";

import { useEffect, useState } from "react";

export const field = "h-10 w-full rounded-full border border-line bg-bg px-4 text-base text-ink placeholder:text-ink-3";

// The US zones a school is in, first and by name (area, city, label); anywhere else opens the full list.
const COMMON: [string, string][] = (
  [["America", "Los_Angeles", "Pacific"], ["America", "Denver", "Mountain"], ["America", "Phoenix", "Arizona"], ["America", "Chicago", "Central"],
    ["America", "New_York", "Eastern"], ["America", "Anchorage", "Alaska"], ["Pacific", "Honolulu", "Hawaii"]] as const
).map(([area, city, label]) => [`${area}/${city}`, `${label} (${city.replaceAll("_", " ")})`]);
const OTHER = "other";

const isCommon = (z: string) => COMMON.some(([c]) => c === z);

// A short US list, then "Other" opens every zone the browser knows. `value` is an IANA name; an empty value is
// replaced by the browser's own zone once mounted.
export function TimezoneField({ id, value, onChange, className = field }: { id: string; value: string; onChange: (zone: string) => void; className?: string }) {
  const [zones, setZones] = useState<string[]>([]);
  const [other, setOther] = useState(false);
  // A value set from outside (Undo in Settings) shows plainly again when it is one of the common zones.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (isCommon(value)) setOther(false);
  }

  useEffect(() => {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    let all: string[] = [];
    try {
      all = Intl.supportedValuesOf("timeZone");
    } catch {
      // Older Safari has no zone list: the common zones plus the browser's own.
      all = [...COMMON.map(([z]) => z), here];
    }
    queueMicrotask(() => {
      const start = value || here;
      setZones(all.includes(start) ? all : [start, ...all]);
      setOther(!isCommon(start));
      if (!value) onChange(here);
    });
    // Runs once: later changes come from this field itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choice = other ? OTHER : value;
  return (
    <>
      <select
        id={id}
        name="timezone"
        value={choice}
        onChange={(e) => {
          const v = e.target.value;
          setOther(v === OTHER);
          if (v !== OTHER) onChange(v);
        }}
        className={className}
      >
        {!value && <option value="" />}
        {COMMON.map(([z, label]) => (
          <option key={z} value={z}>
            {label}
          </option>
        ))}
        <option value={OTHER}>Other</option>
      </select>
      {other && (
        <select name="timezone-other" aria-label="Other timezone" value={value} onChange={(e) => onChange(e.target.value)} className={className}>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      )}
    </>
  );
}
