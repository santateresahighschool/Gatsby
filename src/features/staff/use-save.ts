"use client";

import { toast } from "@/ui/toast";

// One optimistic write: apply at once, commit to the server, revert on refusal, Undo in the toast and on Z.
// TODO(PR #38): replace with write() from src/lib/write.ts when the feedback kit merges; the spec below is its shape,
// except that label may read the server's answer (a claim can land on the waitlist).
type Ok<T> = { ok: true } & T;
type Res<T> = Ok<T> | { ok: false; error: string };

export type Spec<T> = {
  label: string | ((r: Ok<T>) => string);
  apply: () => void;
  revert: () => void;
  commit: () => Promise<Res<T>>;
  undoCommit?: (r: Ok<T>) => Promise<{ ok: boolean }>;
  fail?: (error: string) => void; // default: toast "Not saved"
};

// A write that has not answered in 8 seconds is treated as offline; request ids keep a late answer harmless.
const LIMIT = 8000;
const within = <T,>(p: Promise<T>, fallback: T) =>
  Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), LIMIT))]);

// Undo lives as long as the page does, newest first, shared by every tab.
const stack: (() => void)[] = [];

export function undoLast() {
  stack.pop()?.();
}

export async function write<T>(spec: Spec<T>): Promise<Res<T>> {
  spec.apply();
  const offline = { ok: false as const, error: "offline" };
  const res = navigator.onLine ? await within(spec.commit().catch(() => offline), offline) : offline;
  if (!res.ok) {
    spec.revert();
    if (spec.fail) spec.fail(res.error);
    else toast("Not saved");
    return res;
  }
  const text = typeof spec.label === "function" ? spec.label(res) : spec.label;
  if (!spec.undoCommit) {
    toast(text);
    return res;
  }
  let done = false;
  const undo = async () => {
    if (done) return;
    done = true;
    const i = stack.indexOf(undo);
    if (i >= 0) stack.splice(i, 1);
    spec.revert();
    const back = await spec.undoCommit!(res).catch(() => ({ ok: false }));
    if (!back.ok) {
      spec.apply();
      toast("Not undone");
    }
  };
  stack.push(undo);
  toast(text, undo);
  return res;
}

// A copy of a keyed record without one key, for reverting an optimistic overlay.
export function omit<T>(o: Record<string, T>, k: string): Record<string, T> {
  const r = { ...o };
  delete r[k];
  return r;
}
