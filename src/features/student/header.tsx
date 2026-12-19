"use client";

import { useState } from "react";
import { signOut } from "@/features/auth/actions";
import { useFlag } from "@/features/settings/use-flags";
import { cn } from "@/lib/cn";
import { Sheet } from "@/ui/drawer";
import { Switch } from "@/ui/switch";
import { toast } from "@/ui/toast";
import { setBoardHidden } from "./actions";
import { FLUSH_SHEET } from "./fmt";
import { GradeRow } from "./grade-row";
import { InstallHint } from "./install-hint";
import { useViewer } from "./viewer";

// `install` shows the Home Screen line, which is for students only; staff duty pages share this header without it.
export function Header({ title, install, account }: { title: string; install?: boolean; account?: [boolean, (v: boolean) => void] }) {
  const own = useState(false);
  const [open, setOpen] = account ?? own;
  const me = useViewer();
  const board = useFlag("leaderboard") && !!install;
  const [hidden, setHidden] = useState(me.hideOnBoard ?? false);
  const hide = async (v: boolean) => {
    setHidden(v);
    const r = await setBoardHidden(v).catch(() => ({ ok: false }));
    if (!r.ok) {
      setHidden(!v);
      toast("Couldn't save that. Try again.");
    }
  };
  const initials = me.name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  return (
    <>
      <header className="flex items-center justify-between gap-3 px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-1 min-[900px]:pt-6">
        <h1 className="display min-w-0 break-words hyphens-auto text-[28px] leading-9 max-[259px]:text-[22px] max-[259px]:leading-[28px]">{title}</h1>
        <button
          aria-label="Account"
          onClick={() => setOpen(true)}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-panel text-[16px] font-medium text-ink-2 active:opacity-60 min-[900px]:hidden"
        >
          {initials}
        </button>
        <Sheet open={open} onOpenChange={setOpen} title="Account" className={FLUSH_SHEET}>
          <div className="flex flex-col gap-2">
            <div className="flex min-h-[52px] flex-col justify-center rounded-sheet bg-panel px-4 py-3">
              <span className="min-w-0 break-words font-medium">{me.name}</span>
              {me.place && <span className="mt-0.5 min-w-0 break-words text-[15px] text-ink-3">{me.place}</span>}
            </div>
            {install ? (
              <GradeRow grade={me.grade} onDone={() => setOpen(false)} />
            ) : (
              me.grade && <div className="num flex min-h-[52px] items-center rounded-sheet bg-panel px-4 py-3 text-ink-2">Grade {me.grade}</div>
            )}
            {board && (
              <div className="flex min-h-[52px] items-center justify-between gap-3 rounded-sheet bg-panel px-4 py-3">
                <span>Show me on the Leaderboard</span>
                <Switch checked={!hidden} onChange={(v) => hide(!v)} label="Show me on the Leaderboard" />
              </div>
            )}
            <SignOut />
          </div>
        </Sheet>
      </header>
      {install && <InstallHint />}
    </>
  );
}

// Signing back in takes an emailed code, so the first tap only asks; the form action runs from the confirming button.
function SignOut() {
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button type="button" onClick={() => setAsk(true)} className="flex h-[52px] w-full items-center rounded-sheet bg-panel px-4 text-bad active:opacity-60">
        Sign out
      </button>
    );
  return (
    <form action={signOut} className="grid grid-cols-2 gap-2">
      <button type="button" autoFocus onClick={() => setAsk(false)} className="flex h-[52px] items-center justify-center rounded-sheet bg-panel px-4 font-medium active:opacity-60">
        Cancel
      </button>
      <button type="submit" className="flex h-[52px] items-center justify-center rounded-sheet bg-panel px-4 font-medium text-bad active:opacity-60">
        Sign out?
      </button>
    </form>
  );
}

export function Pills<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  // Arrow keys move between tabs, and only the selected tab sits in the tab order (the tablist pattern).
  const step = (e: React.KeyboardEvent, i: number) => {
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = items[(to + items.length) % items.length];
    onChange(next.id);
    (e.currentTarget.parentElement?.children[items.indexOf(next)] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto px-4 pt-3 pb-1 [scrollbar-width:none] min-[900px]:px-5">
      {items.map((i, n) => (
        <button
          key={i.id}
          role="tab"
          aria-selected={value === i.id}
          aria-label={i.count ? `${i.label}, ${i.count}` : undefined}
          tabIndex={value === i.id ? 0 : -1}
          onClick={() => onChange(i.id)}
          onKeyDown={(e) => step(e, n)}
          className={cn(
            "h-11 shrink-0 rounded-full px-4 text-[16px] font-medium whitespace-nowrap transition-colors active:opacity-60 min-[900px]:h-9",
            value === i.id ? "bg-panel text-ink" : "text-ink-3 min-[900px]:hover:bg-panel/60 min-[900px]:hover:text-ink-2",
          )}
        >
          {i.label}
          {!!i.count && <span aria-hidden className="num ml-1.5 text-ink-3">{i.count}</span>}
        </button>
      ))}
    </div>
  );
}
