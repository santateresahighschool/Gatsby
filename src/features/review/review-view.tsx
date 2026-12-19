"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SignupRow } from "@/db/types";
import { toast } from "@/ui/toast";
import { write } from "@/lib/write";
import { Segmented, ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { useQueryState } from "@/features/teacher/use-query-state";
import { confirmReview, type Confirmed } from "./actions";
import { Confirm } from "./confirm";
import { Caught, Deck } from "./deck";
import { Grid } from "./grid";
import type { CardHandle } from "./review-card";
import { fallback, type Decision } from "./stage";

const MODES = [
  { id: "deck", label: "Deck" },
  { id: "grid", label: "Grid" },
];

// stage: deciding. confirm and saving: the sheet is up. leaving and dissolve: the sheet slides off, then what is left behind it
// fades and rises away in place and the done state settles in where the cards were (ADR 0059, 0065).
type Phase = "stage" | "confirm" | "saving" | "leaving" | "dissolve";

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const WAIT = "Could not save. Try again.";

export function ReviewView() {
  const store = useTeacher();
  const [mode, setMode] = useQueryState("mode", "deck");
  const [staged, setStaged] = useState<Record<string, Decision>>({});
  const [trail, setTrail] = useState<string[]>([]);
  const [enter, setEnter] = useState<{ id: string; dir: 1 | -1 }>();
  const [phase, setPhase] = useState<Phase>("stage");
  const [error, setError] = useState<string>();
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
  const pick = useCallback((r: SignupRow) => staged[r.id] ?? (grid ? fallback(r) : undefined), [staged, grid]);
  const rest = queue.filter((r) => !staged[r.id]);
  const front = rest[0];
  const allDecided = queue.length > 0 && queue.every((r) => pick(r));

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
        const left = new Set(r.skipped);
        const settle = () => {
          const keep = (l: string[]) => l.filter((i) => !left.has(i));
          setDone({ present: keep(yes).length, absent: keep(no).length });
          if (yes.length) store.mark(keep(yes), "present", true);
          if (no.length) store.mark(keep(no), "absent", true);
          setStaged({});
          setTrail([]);
          if (left.size) toast.info(`${left.size} could not be saved and stay in Review.`);
          setPhase("stage");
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

  const send = (dir: 1 | -1) => fling.current?.fling(dir);
  useHotkeys(
    grid
      ? { "mod+enter": () => allDecided && !document.querySelector("[role=dialog]") && setPhase("confirm") }
      : { d: (e) => !e.repeat && send(1), arrowright: (e) => !e.repeat && send(1), a: (e) => !e.repeat && send(-1), arrowleft: (e) => !e.repeat && send(-1), w: (e) => !e.repeat && trail.length > 0 && back() },
    phase === "stage",
  );

  const switchTo = (m: string) => {
    setMode(m);
    if (m === "deck" && queue.length && queue.every((r) => staged[r.id])) setPhase("confirm");
  };
  const sheet = phase !== "stage" && phase !== "dissolve";
  const last = queue.find((r) => r.id === trail.at(-1)) ?? queue.at(-1);

  return (
    <>
      <ViewHeader crumbs={["Review"]} switcherTop switcher={phase === "stage" ? <Segmented items={MODES} value={grid ? "grid" : "deck"} onChange={switchTo} /> : undefined} />
      <div className="dissolve relative flex min-h-0 flex-1 flex-col" data-s={phase === "dissolve" ? "gone" : undefined}>
        {!queue.length ? (
          <div className="flex flex-1"><Caught done={done} /></div>
        ) : grid ? (
          <Grid
            queue={queue}
            pick={pick}
            flip={(r) => setStaged((s) => ({ ...s, [r.id]: pick(r) === "present" ? "absent" : "present" }))}
            shifts={store.shifts.map((s) => s.id)}
            onConfirm={() => setPhase("confirm")}
          />
        ) : (
          <Deck
            front={front}
            peek={rest[1]}
            ghost={last}
            position={Math.min(queue.length, queue.length - rest.length + 1)}
            total={queue.length}
            enter={enter}
            handle={fling}
            onBack={phase === "stage" && trail.length ? back : undefined}
            onDecide={decide}
          />
        )}
      </div>
      {sheet && (
        <Confirm
          rows={queue}
          pick={pick}
          set={(id, to) => setStaged((s) => ({ ...s, [id]: to }))}
          leaving={phase === "leaving"}
          saving={phase === "saving"}
          error={error}
          onConfirm={confirm}
          onBack={grid ? () => setPhase("stage") : back}
        />
      )}
    </>
  );
}
