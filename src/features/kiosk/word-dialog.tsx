"use client";

import { useEffect, useState } from "react";
import type { ShiftWithCounts } from "@/db/types";
import { dayShort, range } from "@/lib/time";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { pictureOf } from "./check-words";
import type { DoorCounts } from "@/db/check-word";
import { showWord, wordCounts } from "./word-actions";

// The check-in word for a shift, large enough to read across a room. Students tap the same picture out of four on their phones.
export function WordDialog({ shift, open, onClose }: { shift: ShiftWithCounts | undefined; open: boolean; onClose: () => void }) {
  const [word, setWord] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<DoorCounts | null>(null);
  const id = shift?.id;

  // Arrivals show as they happen: the count and the last three names, every 4 seconds while the screen is open.
  useEffect(() => {
    if (!open || !id) return;
    let live = true;
    const tick = () => wordCounts(id).then((c) => live && setCounts(c));
    tick();
    const t = setInterval(tick, 4000);
    return () => {
      live = false;
      clearInterval(t);
      setCounts(null);
    };
  }, [open, id]);

  useEffect(() => {
    if (!open || !id) return;
    let live = true;
    showWord(id).then((r) => {
      if (!live) return;
      setWord(r.ok ? r.word : null);
      setError(r.ok ? "" : r.error);
    });
    return () => {
      live = false;
      setWord(null);
    };
  }, [open, id]);

  async function fresh() {
    if (!id || busy) return;
    setBusy(true);
    const r = await showWord(id, true);
    setBusy(false);
    if (r.ok) setWord(r.word);
    else setError(r.error);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Check-in word" sheet top="14vh" className="w-[420px]">
      <div className="flex flex-col items-center px-6 pt-6 pb-4 text-center">
        <p className="display text-[17px] leading-6">{shift?.title}</p>
        {shift && <p className="num text-ink-3">{dayShort(shift.date)} {range(shift.start, shift.end)}</p>}
        <div aria-live="polite" className="flex min-h-[220px] flex-col items-center justify-center">
          {word ? (
            <>
              <span aria-hidden className="mt-6 grid h-40 w-40 origin-center place-items-center text-[56px] leading-none">
                <span className="scale-[2.8]">{pictureOf(word)}</span>
              </span>
              <p className="display mt-4 text-[40px] leading-[48px]">{word}</p>
            </>
          ) : error ? (
            <p role="alert" className="text-bad">{error}</p>
          ) : (
            <p className="text-ink-3">Loading</p>
          )}
        </div>
        {counts && (
          <div className="mt-2 flex min-h-[52px] flex-col items-center gap-2">
            <p className="num text-ink-2">
              <b className="font-semibold text-ink">{counts.here}</b> of {counts.expected} here{counts.out > 0 && ` · ${counts.out} out`}
            </p>
            <div className="flex max-w-full gap-2 overflow-hidden">
              {counts.recent.map((n) => (
                <span key={n} className="truncate rounded-full bg-wash px-3 py-1 text-[13px] font-medium text-accent">
                  {n}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center justify-end gap-3 p-3 pt-0 max-[899px]:p-5 max-[899px]:pt-0">
        <Button variant="quiet" size="sheet" onClick={fresh} pending={busy} disabled={!word} className="max-[899px]:w-auto">
          New word
        </Button>
        <Button variant="primary" size="sheet" onClick={onClose}>
          Done
        </Button>
      </div>
    </Dialog>
  );
}
