// The feedback engine (ADR 0028): toasts, optimistic writes with one undo stack per page, and the
// offline queue. No React here, so node:test drives it; src/ui/toast.tsx and sync-status render it.

export type Result = { ok: true } | { ok: false; error: string };

/**
 * A server action. `requestId` names one intent: a write's replay after the network dropped and its
 * Retry both send the same id, so the action MUST be idempotent on it (a second call with an id it
 * has already applied changes nothing and returns ok), and a refused call must leave no trace so the
 * Retry runs again. Every undo and every redo is a new intent with a new id.
 */
export type Commit = (requestId: string) => Promise<Result>;

/**
 * One optimistic save: `write({ label, apply, revert, commit, undoCommit, key, fail, quiet })`.
 *
 * apply() runs at once, the toast says `label` with Undo, and commit() makes it true on the server.
 * Server calls on one `key` run one at a time in the order they were made (an undo waits for its
 * commit), and keys run side by side. When a key goes quiet, the screen is put back to what the
 * server confirmed: a refused write reverts and toasts `fail` with Retry, unless a newer write to the
 * same key already landed, in which case it was overwritten anyway and stays silent. Without
 * undoCommit the write still saves but has no Undo, because an undo that never reaches the database
 * would lie.
 *
 * apply and revert are each other's inverse and are always called alternately, never twice in a row.
 */
export type WriteSpec = {
  label: string; // what the done toast says: "Marked Maya present"
  apply: () => void; // optimistic local change, runs synchronously
  revert: () => void; // puts the local state back
  commit: Commit; // the server action that makes it true
  undoCommit?: Commit; // the server action that undoes it; required for Undo
  key: string; // the one thing it changes, "entity:id:field"; writes to one key run in order
  fail?: string; // failure lead, default "Could not save": "Could not mark Maya present"
  quiet?: boolean; // no done toast (the caller shows its own feedback); failures still toast
};

export type ToastTone = "info" | "success" | "error";
export type ToastItem = { id: number; text: string; tone: ToastTone; action?: { label: string; run: () => void } };
export type SyncState = { pending: number; queued: number; offline: boolean };

const LIFE: Record<ToastTone, number> = { info: 6000, success: 6000, error: 10000 };
// A toast with a button (Undo) stays long enough for a screen reader to finish the announcement and reach it.
const ACTION_LIFE = 12000;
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
  arm(id, action ? Math.max(life, ACTION_LIFE) : life);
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
// the undo stack, so its Undo button and ⌘Z are the same thing, and a redo callback lets ⇧Z redo it.
export function toast(text: string, undo?: () => void, redo?: () => void): number {
  if (!undo) return show(text, "info");
  return remember(entry(text, redo, undo));
}
toast.success = (text: string, opts: { undo?: () => void } = {}) => (opts.undo ? remember(entry(text, undefined, opts.undo)) : show(text, "success"));
toast.error = (text: string, opts: { retry?: () => void } = {}) => show(text, "error", opts.retry && { label: "Retry", run: opts.retry });
toast.info = (text: string, ms?: number, action?: { label: string; run: () => void }) => show(text, "info", action, ms);

// A write's life. `local` is whether apply() is on screen, `has` whether the server last confirmed it.
//
//   pending    applied, its commit not yet settled             -> committed | failed, or undoing on Undo
//   committed  applied and confirmed                            -> undoing on Undo
//   undoing    reverted, its server undo not yet settled         -> undone, or committed if the undo fails
//   undone     reverted, and the server does not have it         -> pending on Redo
//   failed     the server refused; reverted, off both stacks     -> pending on Retry
//
// An undo or redo whose server side already matches is skipped, so undoing a write whose commit then
// fails never calls undoCommit, never reverts twice and never offers Retry: the user got what he asked.
type State = "pending" | "committed" | "undoing" | "undone" | "failed";

type Entry = {
  label: string;
  apply?: () => void; // absent for an old toast(text, undo) with no redo
  revert: () => void;
  w?: WriteSpec; // absent for old toast() callers, whose callbacks are the whole undo and redo
  seq: number;
  scope: string;
  state: State;
  local: boolean;
  has: boolean;
  commitId: string;
  undoId: string;
  error?: string;
  toastId?: number;
};

let seq = 0;
const rid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

function entry(label: string, apply: (() => void) | undefined, revert: () => void, w?: WriteSpec): Entry {
  return { label, apply, revert, w, seq: seq++, scope, state: "committed", local: true, has: true, commitId: "", undoId: "" };
}

// The only place apply and revert are called, so each flips the screen at most once.
function setLocal(e: Entry, on: boolean) {
  if (e.local === on) return;
  e.local = on;
  if (on) e.apply?.();
  else e.revert();
}

// The undo stack, one per page (see setScope).

let undos: Entry[] = [];
let redos: Entry[] = [];
let scope = "";

const push = (e: Entry) => (undos = [...undos.filter((x) => x !== e).slice(-(MAX_UNDO - 1)), e]);
const undoable = (e: Entry) => !e.w || !!e.w.undoCommit;

function forget(e: Entry) {
  undos = undos.filter((x) => x !== e);
  redos = redos.filter((x) => x !== e);
  if (e.toastId) dismiss(e.toastId);
}

function remember(e: Entry): number {
  redos = [];
  if (undoable(e)) push(e);
  if (e.w?.quiet) return 0;
  const action = undoable(e) ? { label: "Undo", run: () => void undoEntry(e) } : undefined;
  e.toastId = show(e.label, "success", action);
  return e.toastId;
}

export function write(w: WriteSpec): Promise<boolean> {
  const e = entry(w.label, w.apply, w.revert, w);
  e.state = "pending";
  e.local = e.has = false;
  e.commitId = rid();
  setLocal(e, true);
  remember(e);
  return run(e, "commit");
}

// Retry is the same intent, so it keeps its request id.
function retry(e: Entry) {
  if (e.state !== "failed" || e.scope !== scope) return;
  // A retry reaches the server after anything already queued, so it orders after them too.
  e.seq = seq++;
  e.state = "pending";
  setLocal(e, true);
  remember(e);
  void run(e, "commit");
}

export function undo(): Promise<boolean> {
  const e = undos[undos.length - 1];
  if (!e) {
    show("Nothing to undo", "info", undefined, 2000);
    return Promise.resolve(false);
  }
  return undoEntry(e);
}

async function undoEntry(e: Entry, again = false): Promise<boolean> {
  if (!undos.includes(e) || e.scope !== scope) return false;
  undos = undos.filter((x) => x !== e);
  if (e.toastId) dismiss(e.toastId);
  setLocal(e, false);
  show(`Undid: ${e.label}`, "info");
  if (e.apply) redos.push(e);
  if (!e.w) return true;
  e.state = "undoing";
  if (!again) e.undoId = rid();
  return run(e, "undo");
}

export function redo(): Promise<boolean> {
  const e = redos.pop();
  if (!e) {
    show("Nothing to redo", "info", undefined, 2000);
    return Promise.resolve(false);
  }
  setLocal(e, true);
  push(e);
  e.toastId = show(`Redid: ${e.label}`, "success", { label: "Undo", run: () => void undoEntry(e) });
  if (!e.w) return Promise.resolve(true);
  e.state = "pending";
  e.commitId = rid();
  return run(e, "commit");
}

// Undo, redo and Retry belong to the page they were made on, because their callbacks hold that
// page's state. A new pathname empties both stacks and takes the buttons off every toast. Writes and
// server undos already sent still finish, and still revert if the server refuses them.
export function setScope(path: string) {
  if (path === scope) return;
  const first = !scope;
  scope = path;
  if (first) {
    // The first page to mount adopts anything made before it did.
    [...undos, ...redos, ...[...lanes.values()].flatMap((l) => l.entries)].forEach((e) => (e.scope = path));
    return;
  }
  undos = [];
  redos = [];
  if (!items.some((t) => t.action)) return;
  items = items.map((t) => (t.action ? { ...t, action: undefined } : t));
  emit();
}

// Lanes: the server calls for one key, one at a time, in the order they were made.

type Lane = { tail: Promise<void>; n: number; entries: Entry[] };
const lanes = new Map<string, Lane>();

function run(e: Entry, dir: "commit" | "undo"): Promise<boolean> {
  const w = e.w!;
  const lane = lanes.get(w.key) ?? { tail: Promise.resolve(), n: 0, entries: [] };
  lanes.set(w.key, lane);
  lane.entries = [...lane.entries.filter((x) => x !== e), e].sort((a, b) => a.seq - b.seq);
  const goal = dir === "commit";
  const op: Op = { seq: seq++, id: goal ? e.commitId : e.undoId, commit: goal ? w.commit : w.undoCommit! };
  lane.n++;
  active++;
  refresh();
  return new Promise((resolve) => {
    lane.tail = lane.tail.then(async () => {
      let r: Result = { ok: true };
      try {
        if (e.has !== goal) r = await send(op);
        if (r.ok) e.has = goal;
        e.error = r.ok ? undefined : r.error;
        lane.n--;
        active--;
        if (lane.n === 0) {
          try {
            settle(w.key, lane);
          } catch (err) {
            // A throwing apply or revert must not strand the lane or reject its tail.
            console.error(err);
          }
        }
      } finally {
        refresh();
        resolve(r.ok);
      }
    });
  });
}

// A key went quiet: make the screen match what the server confirmed. Rewind to the oldest entry that
// disagrees (newest first), then replay what the server holds (oldest first), so apply and revert
// always run in the order the writes were made.
function settle(key: string, lane: Lane) {
  lanes.delete(key);
  const list = lane.entries;
  const off = list.filter((e) => e.local !== e.has).map((e) => ({ e, wanted: e.local }));
  if (off.length) {
    const from = list.indexOf(off[0].e);
    for (let j = list.length - 1; j >= from; j--) setLocal(list[j], false);
    for (let j = from; j < list.length; j++) setLocal(list[j], list[j].has);
  }
  for (const e of list) e.state = e.has ? "committed" : "undone";
  for (const { e, wanted } of off) {
    const here = e.scope === scope;
    if (wanted) {
      e.state = "failed";
      forget(e);
      const superseded = list.slice(list.indexOf(e) + 1).some((n) => n.has);
      if (!superseded) toast.error(`${e.w!.fail ?? "Could not save"}. ${e.error ?? BROKE}`, { retry: here ? () => retry(e) : undefined });
    } else {
      redos = redos.filter((x) => x !== e);
      if (here) push(e);
      toast.error(`Could not undo. ${e.error ?? BROKE}`, { retry: here ? () => void undoEntry(e, true) : undefined });
    }
  }
}

// Sending, and the offline queue. While offline, server calls wait and go out in the order they were
// made (by seq, so one that failed mid-flight goes back in its place, not at the end).

type Op = { seq: number; id: string; commit: Commit; resolve?: (r: Result) => void };

let active = 0; // server calls not yet settled, waiting in a lane, queued or in flight
let inflight = 0;
let flushing = false;
const queue: Op[] = [];
let snap: SyncState = { pending: 0, queued: 0, offline: false };

const online = () => typeof navigator === "undefined" || navigator.onLine !== false;

function refresh() {
  const offline = !online();
  const queued = offline ? active - inflight : queue.length;
  const next = { pending: active - queued, queued, offline };
  if (next.pending !== snap.pending || next.queued !== snap.queued || next.offline !== snap.offline) snap = next;
  emit();
}

export const getSync = () => snap;

// null means the commit threw while offline: keep it for the reconnect instead of failing it.
async function attempt(op: Op): Promise<Result | null> {
  inflight++;
  refresh();
  try {
    return await op.commit(op.id);
  } catch {
    return online() ? { ok: false, error: BROKE } : null;
  } finally {
    inflight--;
    refresh();
  }
}

function enqueue(op: Op): Promise<Result> {
  return new Promise((resolve) => {
    op.resolve = resolve;
    const at = queue.findIndex((q) => q.seq > op.seq);
    queue.splice(at < 0 ? queue.length : at, 0, op);
    refresh();
    if (online()) void flush();
  });
}

async function send(op: Op): Promise<Result> {
  listen();
  if (!online() || queue.length || flushing) return enqueue(op);
  return (await attempt(op)) ?? enqueue(op);
}

export async function flush() {
  if (flushing) return;
  flushing = true;
  while (queue.length && online()) {
    const job = queue[0];
    const r = await attempt(job);
    if (!r) break;
    queue.splice(queue.indexOf(job), 1);
    job.resolve!(r);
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
    if (active === 0) return;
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
  scope = "";
  seq = 0;
  lanes.clear();
  queue.length = 0;
  active = 0;
  inflight = 0;
  flushing = false;
  snap = { pending: 0, queued: 0, offline: false };
}
