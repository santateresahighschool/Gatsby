"use client";

import { useState } from "react";
import { ERRORS } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import type { fileRequest } from "./actions";
import { parseDollars } from "./money";

export type Draft = Parameters<typeof fileRequest>[1];

const field =
  "h-9 w-full rounded-control border border-line bg-bg px-3 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-accent max-[899px]:h-11 max-[899px]:text-[16px]";

// A request is four things: what, how much, from which account, and an optional note. The amount is refused here, in place, before any request goes out.
export function PurchaseForm({ onSubmit, onCancel }: { onSubmit: (d: Draft) => void; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [account, setAccount] = useState("");
  const [note, setNote] = useState("");
  const cents = parseDollars(amount);
  const badAmount = amount.trim() !== "" && cents === null;
  const ready = title.trim() !== "" && cents !== null && account.trim() !== "";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || cents === null) return;
    onSubmit({ title: title.trim(), amountCents: cents, account: account.trim(), note: note.trim() || undefined });
  }

  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onCancel()} className="enter-up flex flex-col gap-3">
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Title" aria-label="Title" className={field} />
      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        inputMode="decimal"
        placeholder="Amount in dollars"
        aria-label="Amount in dollars"
        aria-invalid={badAmount}
        className={cn(field, "num", badAmount && "border-bad focus:border-bad")}
      />
      {badAmount && (
        <p role="alert" className="text-[12px] text-bad max-[899px]:text-[15px]">
          {ERRORS.bad_amount}
        </p>
      )}
      <input value={account} onChange={(e) => setAccount(e.target.value)} maxLength={60} placeholder="Account" aria-label="Account" className={field} />
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note (optional)" aria-label="Note" className={field} />
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="quiet" size="md" onClick={onCancel} className="max-[899px]:h-11 max-[899px]:px-4 max-[899px]:text-[16px]">
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="md" disabled={!ready} className="max-[899px]:h-11 max-[899px]:px-4 max-[899px]:text-[16px]">
          Request
        </Button>
      </div>
    </form>
  );
}
