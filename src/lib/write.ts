// The feedback engine (ADR 0028): toasts, optimistic writes with one global undo stack, and the
// offline queue. No React here, so node:test drives it; src/ui/toast.tsx and sync-status render it.
//
//   write({ label, apply, revert, commit, undoCommit, key, fail })
//
// apply() runs at once, the toast says `label` with Undo, commit() is the server action. If the
// server refuses, revert() runs and an error toast offers Retry. Without undoCommit the write
// still saves, but has no Undo, because an undo that never reaches the database would lie.

export type Result = { ok: true } | { ok: false; error: string };
export type Commit = () => Promise<Result>;

export type WriteSpec = {
  label: string; // what the done toast says: "Marked Maya present"
  apply: () => void; // optimistic local change, runs synchronously
  revert: () => void; // puts the local state back
  commit: Commit; // the server action that makes it true
  undoCommit?: Commit; // the server action that undoes it; required for Undo
  key?: string; // writes to one row share a baseline, so a failure lands on the last confirmed value
  fail?: string; // failure lead, default "Could not save": "Could not mark Maya present"
  quiet?: boolean; // no done toast (the caller shows its own feedback); failures still toast
};

export type ToastTone = "info" | "success" | "error";
export type ToastItem = { id: number; text: string; tone: ToastTone; action?: { label: string; run: () => void } };
export type SyncState = { pending: number; queued: number; offline: boolean };

const LIFE: Record<ToastTone, number> = { info: 6000, success: 6000, error: 10000 };
const MAX_TOASTS = 3;
const MAX_UNDO = 50;
const BROKE = "Something went wrong. Try again.";

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const subscribe = (l: () => void) => {
  listen();
  listeners.add(l);
  return () => void listeners.delete(l);
};

// Toasts

let items: ToastItem[] = [];
let nextId = 1;
const timers = new Map<number, { t: ReturnType<typeof setTimeout> | null; left: number; at: number }>();

const arm = (id: number, ms: number) => timers.set(id, { t: setTimeout(() => dismiss(id), ms), left: ms, at: Date.now() });

function show(text: string, tone: ToastTone, action?: ToastItem["action"], life = LIFE[tone]): number {
  const id = nextId++;
  const keep = items.slice(-(MAX_TOASTS - 1));
  items.filter((t) => !keep.includes(t)).forEach((t) => stopTimer(t.id));
  items = [...keep, { id, text, tone, action }];
  arm(id, life);
  emit();
  return id;
}

function stopTimer(id: number) {
  const tm = timers.get(id);
  if (tm?.t) clearTimeout(tm.t);
  timers.delete(id);
}

export function dismiss(id: number) {
  stopTimer(id);
  if (!items.some((t) => t.id === id)) return;
  items = items.filter((t) => t.id !== id);
  emit();
}

// Hover or focus holds a toast; leaving gives it back the time it had left.
export function pause(id: number) {
  const tm = timers.get(id);
  if (!tm?.t) return;
  clearTimeout(tm.t);
  tm.t = null;
  tm.left -= Date.now() - tm.at;
}

export function resume(id: number) {
  const tm = timers.get(id);
  if (!tm || tm.t) return;
  arm(id, Math.max(tm.left, 1000));
}

export const getToasts = () => items;

// toast(text, undo?, redo?) is the old signature and still works: an undo callback puts the toast on
// the global stack, so its Undo button and ⌘Z are the same thing, and a redo callback lets ⇧Z redo it.
export function toast(text: string, undo?: () => void, redo?: () => void): number {
  if (!undo) return show(text, "info");
  return remembered({ label: text, revert: undo, reapply: redo });
}
toast.success = (text: string, opts: { undo?: () => void } = {}) => (opts.undo ? remembered({ label: text, revert: opts.undo }) : show(text, "success"));
toast.error = (text: string, opts: { retry?: () => void } = {}) => show(text, "error", opts.retry && { label: "Retry", run: opts.retry });
toast.info = (text: string, ms?: number) => show(text, "info", undefined, ms);

// The undo stack

type Entry = {
  label: string;
  revert: () => void;
  reapply?: () => void;
  commit?: Commit;
  undoCommit?: Commit;
  key?: string;
  toastId?: number;
};

let undos: Entry[] = [];
let redos: Entry[] = [];

const push = (e: Entry) => (undos = [...undos.slice(-(MAX_UNDO - 1)), e]);
const drop = (e: Entry) => (undos = undos.filter((x) => x !== e));

function remembered(e: Entry): number {
  push(e);
  redos = [];
  e.toastId = show(e.label, "success", { label: "Undo", run: () => void undoEntry(e) });
  return e.toastId;
}

export function write(w: WriteSpec): Promise<boolean> {
  w.apply();
  const entry: Entry | null = w.undoCommit ? { label: w.label, revert: w.revert, reapply: w.apply, commit: w.commit, undoCommit: w.undoCommit, key: w.key } : null;
  if (entry && !w.quiet) remembered(entry);
  else if (entry) {
    push(entry);
    redos = [];
  }
  const doneId = !entry && !w.quiet ? show(w.label, "success") : undefined;
  return sync(w.key, w.apply, w.revert, w.commit).then((r) => {
    if (r.ok) return true;
    if (entry) {
      drop(entry);
      if (entry.toastId) dismiss(entry.toastId);
    }
    if (doneId) dismiss(doneId);
    toast.error(`${w.fail ?? "Could not save"}. ${r.error}`, { retry: () => void write(w) });
    return false;
  });
}

export function undo(): Promise<boolean> {
  const e = undos[undos.length - 1];
  if (!e) {
    show("Nothing to undo", "info", undefined, 2000);
    return Promise.resolve(false);
  }
  return undoEntry(e);
}

async function undoEntry(e: Entry): Promise<boolean> {
  if (!undos.includes(e)) return false;
  drop(e);
  if (e.toastId) dismiss(e.toastId);
  e.revert();
  show(`Undid: ${e.label}`, "info");
  if (!e.undoCommit || !e.reapply) {
    if (e.reapply) redos.push(e); // an old toast(text, undo, redo): its callbacks are the whole undo and redo
    return true;
  }
  const r = await sync(e.key, e.revert, e.reapply, e.undoCommit);
  if (r.ok) {
    redos.push(e);
    return true;
  }
  push(e);
  toast.error(`Could not undo. ${r.error}`, { retry: () => void undoEntry(e) });
  return false;
}

export async function redo(): Promise<boolean> {
  const e = redos.pop();
  if (!e?.reapply) {
    show("Nothing to redo", "info", undefined, 2000);
    return false;
  }
  e.reapply();
  push(e);
  e.toastId = show(`Redid: ${e.label}`, "success", { label: "Undo", run: () => void undoEntry(e) });
  if (!e.commit) return true;
  const r = await sync(e.key, e.reapply, e.revert, e.commit);
  if (r.ok) return true;
  drop(e);
  dismiss(e.toastId);
  toast.error(`Could not redo. ${r.error}`, {
    retry: () => {
      redos.push(e);
      void redo();
    },
  });
  return false;
}

// Rapid writes to one key share a baseline (the same rule as useWriter in use-flags): while any
// are in flight nothing reverts, and when the last one settles badly the row returns to what the
// server last confirmed, not to a stale step.
const groups = new Map<string, { n: number; base: () => void }>();

async function sync(key: string | undefined, forward: () => void, back: () => void, commit: Commit): Promise<Result> {
  if (!key) {
    const r = await send(commit);
    if (!r.ok) back();
    return r;
  }
  const g = groups.get(key) ?? { n: 0, base: back };
  groups.set(key, g);
  g.n++;
  const r = await send(commit);
  g.n--;
  if (r.ok) g.base = forward;
  if (g.n === 0) {
    groups.delete(key);
    if (!r.ok) g.base();
  }
  return r;
}

// Sending, and the offline queue. While offline, commits wait in order and flush on reconnect.

let inflight = 0;
let flushing = false;
const queue: { commit: Commit; resolve: (r: Result) => void }[] = [];
let snap: SyncState = { pending: 0, queued: 0, offline: false };

const online = () => typeof navigator === "undefined" || navigator.onLine !== false;

function refresh() {
  const next = { pending: inflight, queued: queue.length, offline: !online() };
  if (next.pending !== snap.pending || next.queued !== snap.queued || next.offline !== snap.offline) snap = next;
  emit();
}

export const getSync = () => snap;

// null means the commit threw while offline: keep it for the reconnect instead of failing it.
async function attempt(commit: Commit): Promise<Result | null> {
  inflight++;
  refresh();
  try {
    return await commit();
  } catch {
    return online() ? { ok: false, error: BROKE } : null;
  } finally {
    inflight--;
    refresh();
  }
}

function enqueue(commit: Commit): Promise<Result> {
  return new Promise((resolve) => {
    queue.push({ commit, resolve });
    refresh();
    if (online()) void flush();
  });
}

async function send(commit: Commit): Promise<Result> {
  listen();
  if (!online() || queue.length || flushing) return enqueue(commit);
  return (await attempt(commit)) ?? enqueue(commit);
}

export async function flush() {
  if (flushing) return;
  flushing = true;
  while (queue.length && online()) {
    const job = queue[0];
    const r = await attempt(job.commit);
    if (!r) break;
    queue.shift();
    job.resolve(r);
  }
  flushing = false;
  refresh();
}

let listening = false;
function listen() {
  if (listening || typeof window === "undefined" || typeof window.addEventListener !== "function") return;
  listening = true;
  window.addEventListener("online", () => void flush());
  window.addEventListener("offline", refresh);
  window.addEventListener("beforeunload", (e) => {
    if (inflight + queue.length === 0) return;
    e.preventDefault();
    e.returnValue = "";
  });
}

// Tests only: forget every toast, entry and queued commit.
export function resetForTests() {
  items.forEach((t) => stopTimer(t.id));
  items = [];
  undos = [];
  redos = [];
  groups.clear();
  queue.length = 0;
  inflight = 0;
  flushing = false;
  snap = { pending: 0, queued: 0, offline: false };
}
