"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { SignupRow } from "@/db/types";
import { toast } from "@/ui/toast";
import { write } from "@/lib/write";
import { useDeviceChoice } from "@/lib/device";
import { Segmented, ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { useListNav } from "@/features/teacher/use-list-nav";
import { confirmReview, type Confirmed } from "./actions";
import { Confirm } from "./confirm";
import { Caught, Deck } from "./deck";
import { neverHadCheckins } from "./fresh";
import { Grid } from "./grid";
import { HoursSheet, type Tweak } from "./hours-sheet";
import { List } from "./list";
import { Requests } from "./requests";
import type { RequestRow } from "./requests-rules";
import { credit, type CardHandle } from "./review-card";
import { fallback, groupTweaks, nextOpen, openLine, packMarks, skipLine, unpackMarks, type Decision } from "./stage";

const MODES = [
  { id: "list", label: "List" },
  { id: "deck", label: "Deck" },
  { id: "grid", label: "Grid" },
];
const IDS = ["list", "deck", "grid"] as const;

// A desktop opens on List, the home page's rows; a phone opens on Deck, where a thumb swipes one card at a time. The
// teacher's own pick is remembered on the device and wins after that.
const WIDE = "(min-width: 900px)";
const onWidth = (l: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
};
const useWide = () => useSyncExternalStore(onWidth, () => window.matchMedia(WIDE).matches, () => true);

// stage: deciding. confirm and saving: the sheet is up. leaving and dissolve: the sheet slides off, then what is left behind it
// fades and rises away in place and the done state settles in where the cards were (ADR 0059, 0065).
type Phase = "stage" | "confirm" | "saving" | "leaving" | "dissolve";

// Marks and hours changes wait in this tab's sessionStorage, so a tap over to Today and back finds them as they were.
const SAVED = "review-marks";
const saved = () => {
  try {
    return sessionStorage.getItem(SAVED);
  } catch {
    return null;
  }
};

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const WAIT = "Could not save. Try again.";

const NONE: Promise<RequestRow[]> = Promise.resolve([]);

export function ReviewView({ requests = NONE }: { requests?: Promise<RequestRow[]> }) {
  const store = useTeacher();
  const [asked, setAsked] = useState(0);
  const { setRequestCount } = store;
  const countAsked = useCallback((n: number) => {
    setAsked(n);
    setRequestCount(n);
  }, [setRequestCount]);
  const [mode, setMode] = useDeviceChoice("review-view", useWide() ? "list" : "deck", IDS);
  const [staged, setStaged] = useState<Record<string, Decision>>({});
  const [trail, setTrail] = useState<string[]>([]);
  const [enter, setEnter] = useState<{ id: string; dir: 1 | -1 }>();
  const [phase, setPhase] = useState<Phase>("stage");
  const [error, setError] = useState<string>();
  const [tweaks, setTweaks] = useState<Record<string, Tweak>>({});
  const [more, setMore] = useState<SignupRow>();
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState<{ present: number; absent: number }>();
  const fling = useRef<CardHandle>(null);
  const finish = useRef<(() => void) | null>(null);
  const alive = useRef(true);

  const queue = useMemo(
    () => store.signups.filter((r) => r.attendance === "review" || r.attendance === "missing_checkout"),
    [store.signups],
  );
  // A done state belongs to the confirm that emptied the queue, not to a later empty one.
  if (queue.length && done) setDone(undefined);
  const grid = mode === "grid";
  const list = mode === "list";
  const pick = useCallback((r: SignupRow) => staged[r.id] ?? (grid ? fallback(r) : undefined), [staged, grid]);
  const rest = queue.filter((r) => !staged[r.id]);
  const front = rest[0];
  // A staged hours change shows on its card and in the confirm sheet as the shift's new credit; the rows themselves stay as the server has them.
  const shown = (r: SignupRow): SignupRow => (tweaks[r.id] ? { ...r, credit: Math.round((credit(r) + tweaks[r.id].delta) * 100) / 100 } : r);
  // What a row was worth before its staged change, read from the server's row since List and Grid hold the shown ones.
  const was = (r: SignupRow) => {
    const o = tweaks[r.id] && queue.find((q) => q.id === r.id);
    return o ? credit(o) : undefined;
  };
  // The hours sheet opens on the row it was asked from, so List and Grid edit any row and Deck edits the front card.
  const openHours = (r: SignupRow) => setMore(queue.find((q) => q.id === r.id));
  const allDecided = queue.length > 0 && queue.every((r) => pick(r));

  // Once the queue is in, the marks left behind by an earlier visit come back, for the rows still waiting. It says nothing (ADR 0065): the rows and the count show them.
  useEffect(() => {
    if (ready || !queue.length) return;
    const back = unpackMarks<Tweak>(saved(), queue.map((r) => r.id));
    if (back) {
      // sessionStorage is only there on the client, so the first paint matches the server and the marks land right after it.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStaged(back.staged);
      setTweaks(back.tweaks);
      setTrail(Object.keys(back.staged));
      if (mode === "deck" && queue.every((r) => back.staged[r.id])) setPhase("confirm");
    }
    setReady(true);
  }, [ready, queue, mode]);
  useEffect(() => {
    if (!ready) return;
    try {
      if (Object.keys(staged).length) sessionStorage.setItem(SAVED, packMarks(staged, tweaks));
      else sessionStorage.removeItem(SAVED);
    } catch {}
  }, [ready, staged, tweaks]);

  const decide = (to: Decision) => {
    if (!front) return;
    setDone(undefined);
    setStaged((s) => ({ ...s, [front.id]: to }));
    setTrail((t) => [...t, front.id]);
    setEnter(undefined);
    if (rest.length === 1) setPhase("confirm");
  };

  // Back steps one card back and flies it in from the side it left, with no toast and nothing to undo.
  const back = () => {
    if (fling.current?.busy()) return; // the card is still leaving; its decision lands in a moment
    const id = trail.at(-1) ?? (phase === "confirm" ? queue.at(-1)?.id : undefined);
    if (!id) return;
    const was = staged[id];
    setStaged((s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== id)));
    setTrail((t) => t.filter((x) => x !== id));
    setEnter({ id, dir: was === "present" ? 1 : -1 });
    setPhase("stage");
  };

  // A staged hours change lands as one ledger line on top of the shift's credit, after the present mark that created that credit, so the
  // student sees "2h shift" and "minus 1h, left early" in their history. Rows that share a change and a reason go in one call.
  const applyTweaks = (ids: string[]) => {
    for (const g of groupTweaks(queue, tweaks, ids)) store.addHours(g.who, g.delta, g.reason);
  };

  const confirm = () => {
    if (phase !== "confirm" || !allDecided) return;
    const ids = (d: Decision) => queue.filter((r) => pick(r) === d).map((r) => r.id);
    const [yes, no] = [ids("present"), ids("absent")];
    setError(undefined);
    // The sheet stays up while the write runs. A refused write puts it back with the reason; the engine's own
    // Retry toast would be a second door to the same thing, so a failure is answered here and not returned to it.
    void write({
      label: `Confirmed ${queue.length} decisions`,
      key: "review:confirm",
      quiet: true,
      apply: () => setPhase("saving"),
      revert: () => setPhase("confirm"),
      commit: async (id) => {
        let r: Confirmed;
        try {
          r = await confirmReview(id, yes, no);
        } catch (e) {
          if (navigator.onLine === false) throw e;
          r = { ok: false, error: WAIT };
        }
        if (!r.ok) {
          setError(r.error);
          setPhase("confirm");
          return { ok: true };
        }
        const left = new Set(r.skipped.map((s) => s.id));
        const settle = () => {
          const keep = (l: string[]) => l.filter((i) => !left.has(i));
          const stays = <V,>(o: Record<string, V>) => Object.fromEntries(Object.entries(o).filter(([k]) => left.has(k)));
          setDone({ present: keep(yes).length, absent: keep(no).length });
          if (yes.length) store.mark(keep(yes), "present", true);
          if (no.length) store.mark(keep(no), "absent", true);
          applyTweaks(keep(yes));
          // Rows the server refused keep the mark and hours change the teacher chose, so a fix on the other side is one more Confirm.
          setStaged(stays);
          setTweaks(stays);
          setTrail((t) => t.filter((i) => left.has(i)));
          if (left.size) toast.info(skipLine(queue, r.skipped));
          setPhase(left.size && mode === "deck" ? "confirm" : "stage");
        };
        if (alive.current) {
          finish.current = settle;
          setPhase("leaving");
        } else settle();
        return { ok: true };
      },
    });
  };

  useEffect(() => {
    const ms = still() ? 120 : 300;
    if (phase !== "leaving" && phase !== "dissolve") return;
    const t = window.setTimeout(() => {
      if (phase === "leaving") setPhase("dissolve");
      else {
        finish.current?.();
        finish.current = null;
      }
    }, ms);
    return () => window.clearTimeout(t);
  }, [phase]);

  // Leaving mid-dissolve still lands the marks the server already took.
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      finish.current?.();
      finish.current = null;
    };
  }, []);

  const openMore = () => front && !fling.current?.busy() && setMore(front);
  const send = (dir: 1 | -1) => fling.current?.fling(dir);
  // List's cursor: J and K move it, A and D (or N, as on Signups) mark its row and step to the next open one, H opens its hours.
  // With no cursor yet a mark lands on the first open row, so A A A works from a cold start.
  const ids = queue.map((r) => r.id);
  const nav = useListNav(list ? ids : []);
  const at = () => nav.current ?? queue.find((r) => !pick(r))?.id;
  const markAt = (to: Decision) => {
    const id = at();
    if (!id) return;
    setStaged((s) => ({ ...s, [id]: to }));
    nav.setCurrent(nextOpen(ids, (x) => x !== id && !pick(queue.find((r) => r.id === x)!), id));
  };
  // Confirm with rows still open says how many and puts the cursor on the first, instead of doing nothing.
  const tryConfirm = () => {
    if (document.querySelector("[role=dialog]")) return;
    if (allDecided) return setPhase("confirm");
    const open = queue.filter((r) => !pick(r));
    toast.info(openLine(open.length));
    if (list && open[0]) nav.setCurrent(open[0].id);
  };
  const listKeys = {
    j: () => nav.move(1),
    k: () => nav.move(-1),
    a: (e: KeyboardEvent) => !e.repeat && markAt("present"),
    d: (e: KeyboardEvent) => !e.repeat && markAt("absent"),
    n: (e: KeyboardEvent) => !e.repeat && markAt("absent"),
    h: () => {
      const r = queue.find((q) => q.id === at());
      if (r && pick(r) !== "absent") setMore(r);
    },
  };
  useHotkeys(
    grid || list
      ? { "mod+enter": tryConfirm, ...(list ? listKeys : {}) }
      : { d: (e) => !e.repeat && send(1), arrowright: (e) => !e.repeat && send(1), a: (e) => !e.repeat && send(-1), arrowleft: (e) => !e.repeat && send(-1), w: (e) => !e.repeat && openMore(), arrowup: (e) => !e.repeat && openMore(), s: (e) => !e.repeat && trail.length > 0 && back(), arrowdown: (e) => !e.repeat && trail.length > 0 && back() },
    phase === "stage" && !more,
  );

  const switchTo = (m: string) => {
    if (!(IDS as readonly string[]).includes(m)) return;
    setMode(m as (typeof IDS)[number]);
    if (m === "deck" && queue.length && queue.every((r) => staged[r.id])) setPhase("confirm");
  };
  const sheet = phase !== "stage" && phase !== "dissolve";
  const last = queue.find((r) => r.id === trail.at(-1)) ?? queue.at(-1);

  return (
    <>
      <ViewHeader crumbs={["Review"]} switcherTop switcher={phase === "stage" ? <Segmented items={MODES} value={mode} onChange={switchTo} /> : undefined} />
      <Suspense fallback={null}>
        <Requests load={requests} onCount={countAsked} />
      </Suspense>
      <div className="dissolve relative flex min-h-0 flex-1 flex-col" data-s={phase === "dissolve" ? "gone" : undefined}>
        {!queue.length ? (
          asked > 0 ? null : 
          <div className="flex flex-1"><Caught done={done} fresh={!done && neverHadCheckins(store.shifts.length, store.signups.length)} onNew={() => store.openCreate()} /></div>
        ) : list ? (
          <List
            queue={queue.map(shown)}
            pick={pick}
            was={was}
            onHours={openHours}
            cursor={nav.current}
            onCursor={nav.setCurrent}
            set={(r, to) => {
              setStaged((s) => (to ? { ...s, [r.id]: to } : Object.fromEntries(Object.entries(s).filter(([k]) => k !== r.id))));
              if (!to) setTrail((t) => t.filter((x) => x !== r.id));
            }}
            onConfirm={() => setPhase("confirm")}
            onMarkClean={(rows) => setStaged((s) => ({ ...s, ...Object.fromEntries(rows.map((r) => [r.id, "present" as const])) }))}
          />
        ) : grid ? (
          <Grid
            queue={queue.map(shown)}
            pick={pick}
            was={was}
            onHours={openHours}
            flip={(r) => setStaged((s) => ({ ...s, [r.id]: pick(r) === "present" ? "absent" : "present" }))}
            shifts={store.shifts.map((s) => s.id)}
            onConfirm={() => setPhase("confirm")}
          />
        ) : (
          <Deck
            front={front && shown(front)}
            peek={rest[1] && shown(rest[1])}
            ghost={last && shown(last)}
            was={front && was(front)}
            onMore={openMore}
            position={Math.min(queue.length, queue.length - rest.length + 1)}
            total={queue.length}
            enter={enter}
            handle={fling}
            onBack={phase === "stage" && trail.length ? back : undefined}
            onDecide={decide}
          />
        )}
      </div>
      <HoursSheet
        row={more}
        tweak={more && tweaks[more.id]}
        onClose={() => setMore(undefined)}
        onSave={(t) => {
          const id = more?.id;
          if (id) setTweaks((cur) => (t ? { ...cur, [id]: t } : Object.fromEntries(Object.entries(cur).filter(([k]) => k !== id))));
          setMore(undefined);
        }}
      />
      {sheet && (
        <Confirm
          rows={queue.map(shown)}
          pick={pick}
          set={(id, to) => setStaged((s) => ({ ...s, [id]: to }))}
          leaving={phase === "leaving"}
          saving={phase === "saving"}
          error={error}
          onConfirm={confirm}
          backLabel={list ? "Back to list" : "Back to cards"}
          onBack={mode === "deck" ? back : () => setPhase("stage")}
        />
      )}
    </>
  );
}
