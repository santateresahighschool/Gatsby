"use client";

import { useState } from "react";
import type { PurchaseRequest, PurchaseStatus } from "@/db/types";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import { formatDollars } from "./money";

const STATUS: Record<PurchaseStatus, { dot: string; word: string }> = {
  requested: { dot: "bg-warn", word: "Waiting" },
  approved: { dot: "bg-ok", word: "Approved" },
  denied: { dot: "bg-bad", word: "Denied" },
  withdrawn: { dot: "bg-ink-3", word: "Withdrawn" },
};

const tap = "max-[899px]:h-11 max-[899px]:px-4 max-[899px]:text-[16px]";

type Props = { r: PurchaseRequest; busy?: boolean; canDecide: boolean; onApprove: () => void; onDeny: (reason: string) => void };

// One request: what it is and how much, who asked from which account, and where it stands. A waiting row also holds Approve and Deny.
export function PurchaseRow({ r, busy, canDecide, onApprove, onDeny }: Props) {
  const [denying, setDenying] = useState(false);
  const [reason, setReason] = useState("");
  const s = STATUS[r.status];
  const text = reason.trim();

  const send = () => {
    if (!text) return;
    onDeny(text);
    setDenying(false);
  };

  return (
    <li className="flex flex-col gap-1 border-t border-line py-4 first:border-t-0 max-[899px]:py-4">
      <div className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 truncate text-[13px] font-medium text-ink max-[899px]:text-[17px]">{r.title}</span>
        <span className="num shrink-0 text-[13px] text-ink max-[899px]:text-[17px]">{formatDollars(r.amountCents)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 text-[12px] text-ink-2 max-[899px]:text-[15px]">
        <span className="min-w-0 truncate">
          {r.account} · {r.requestedBy.name}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span aria-hidden className={cn("size-1.5 rounded-full", s.dot)} />
          {s.word}
        </span>
      </div>
      {r.note && <p className="text-[12px] text-ink-3 max-[899px]:text-[15px]">{r.note}</p>}
      {r.reason && <p className="text-[12px] text-ink-3 max-[899px]:text-[15px]">{r.reason}</p>}
      {canDecide && r.status === "requested" && !busy && (
        <div className="mt-2 flex items-center gap-2 max-[899px]:flex-col max-[899px]:items-stretch">
          {denying ? (
            <>
              <input
                autoFocus
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") send();
                  if (e.key === "Escape") setDenying(false);
                }}
                maxLength={300}
                placeholder="Reason"
                aria-label={`Reason for denying ${r.title}`}
                className="h-9 min-w-0 flex-1 rounded-control border border-line bg-bg px-3 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-accent max-[899px]:h-11 max-[899px]:text-[16px]"
              />
              <Button variant="ink" size="md" disabled={!text} onClick={send} className={tap}>
                Deny
              </Button>
              <Button variant="quiet" size="md" onClick={() => setDenying(false)} className={tap}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button variant="primary" size="md" onClick={onApprove} className={tap}>
                Approve
              </Button>
              <Button variant="outline" size="md" onClick={() => setDenying(true)} className={tap}>
                Deny
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  );
}
