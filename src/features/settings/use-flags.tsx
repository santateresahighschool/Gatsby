"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/ui/toast";
import { updateSetting } from "./actions";
import { formatValue } from "./format";
import { defaultOf, featureKey, isFeatureOn, settingById, type FeatureId, type Json } from "./registry";

type Values = Record<string, Json>;
type Ctx = { values: Values; apply: (patch: Values) => void; canWrite: boolean };

const Flags = createContext<Ctx | null>(null);

// Holds the school's settings on the client, so a toggle flips every surface at once. Server
// layouts pass `initial`; students get only the flags they may know and `canWrite` false.
export function FlagsProvider({ initial, canWrite, children }: { initial: Values; canWrite: boolean; children: React.ReactNode }) {
  const [values, setValues] = useState<Values>(initial);
  const apply = useCallback((patch: Values) => setValues((cur) => ({ ...cur, ...patch })), []);
  const ctx = useMemo(() => ({ values, apply, canWrite }), [values, apply, canWrite]);
  return <Flags.Provider value={ctx}>{children}</Flags.Provider>;
}

const valueOf = (c: Ctx | null, id: string): Json => c?.values[id] ?? defaultOf(id);

export function useSetting(id: string): Json {
  return valueOf(useContext(Flags), id);
}

export function useFlag(feature: FeatureId): boolean {
  return isFeatureOn(valueOf(useContext(Flags), featureKey(feature)));
}

// Every feature switch at once, for lists that filter by feature, such as the palette.
export function useFeatureOn(): (f: string) => boolean {
  const c = useContext(Flags);
  return (f) => isFeatureOn(valueOf(c, `feature.${f}`));
}

export function useCanWrite(): boolean {
  return useContext(Flags)?.canWrite ?? false;
}

function say(id: string, value: Json): string {
  const e = settingById(id);
  if (!e) return "Saved";
  return e.control.type === "toggle" ? `${e.label} ${value ? "on" : "off"}` : `${e.label} set to ${formatValue(id, value)}`;
}

type Opts = { quiet?: boolean };
type Change = [id: string, value: Json];
type Pending = { n: number; base: Json };

// Optimistic writer. Flips the value at once, saves through the server action, and on
// failure puts the last saved value back and says why, and success toasts with Undo. Undo is just the same writer with the old value.
export function useWriter() {
  const ctx = useContext(Flags);
  const ref = useRef(ctx);
  const pending = useRef(new Map<string, Pending>());
  useEffect(() => {
    ref.current = ctx;
  });

  // Rapid changes to one key share a baseline, so a failure lands on what the server last confirmed, not on a stale step.
  const save = useCallback(async (id: string, value: Json): Promise<boolean> => {
    const c = ref.current;
    if (!c?.canWrite) return false;
    const p = pending.current.get(id) ?? { n: 0, base: valueOf(c, id) };
    pending.current.set(id, p);
    p.n++;
    c.apply({ [id]: value });
    const r = await updateSetting(id, value).catch((): { ok: false; error: string } => ({ ok: false, error: "Could not save. Try again." }));
    p.n--;
    if (r.ok) p.base = value;
    else toast(r.error);
    if (p.n === 0) {
      pending.current.delete(id);
      if (!r.ok) ref.current?.apply({ [id]: p.base });
    }
    return r.ok;
  }, []);

  const set = useCallback(
    async (id: string, value: Json, opts: Opts = {}): Promise<void> => {
      const c = ref.current;
      if (!c?.canWrite) return;
      const before = valueOf(c, id);
      const ok = await save(id, value);
      if (ok && !opts.quiet && before !== value) toast(say(id, value), () => void save(id, before));
    },
    [save],
  );

  // Several settings, one toast, one Undo.
  const many = useCallback(
    async (changes: Change[], text: string): Promise<void> => {
      const c = ref.current;
      if (!c?.canWrite) return;
      const olds = changes.map(([id]): Change => [id, valueOf(c, id)]);
      const oks = await Promise.all(changes.map(([id, v]) => save(id, v)));
      const done = olds.filter((_, i) => oks[i]);
      if (done.length) toast(text, () => void Promise.all(done.map(([id, v]) => save(id, v))));
    },
    [save],
  );

  return { set, many };
}

export const useSetter = () => useWriter().set;
