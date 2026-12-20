"use client";

import { useSyncExternalStore } from "react";
import { toast } from "@/ui/toast";
import { setBoardHidden } from "./actions";
import { useViewer } from "./viewer";

// One answer to "show me on the Leaderboard", shared by the Account sheet and the board itself so the two never disagree
// before the server layout hands down the saved value.
let saved: { who: string; hidden: boolean } | null = null;
const subs = new Set<() => void>();
const put = (v: { who: string; hidden: boolean }) => {
  saved = v;
  subs.forEach((f) => f());
};

export function useBoardHidden(): [boolean, (hidden: boolean) => Promise<void>] {
  const me = useViewer();
  const mine = useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => saved, () => null);
  const hidden = mine && mine.who === me.name ? mine.hidden : (me.hideOnBoard ?? false);
  const hide = async (v: boolean) => {
    const before = hidden;
    put({ who: me.name, hidden: v });
    const r = await setBoardHidden(v).catch(() => ({ ok: false }));
    if (!r.ok) {
      put({ who: me.name, hidden: before });
      toast("Couldn't save that. Try again.");
    }
  };
  return [hidden, hide];
}
