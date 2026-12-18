"use client";

// Purchase requests (ADR 0040): the first slice of the student-body ledger. Local state is seeded from the page until the entity cache lands.

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PurchaseRequest, PurchaseStatus } from "@/db/types";
import { write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Empty, InlineError } from "@/ui/feedback";
import { ViewHeader } from "@/features/teacher/header";
import { decideRequest, fileRequest, reopenRequest } from "./actions";
import { formatDollars } from "./money";
import { PurchaseForm, type Draft } from "./purchase-form";
import { PurchaseRow } from "./purchase-row";

// A row keeps its React key when a filed request swaps its temporary id for the server's, and `saving` holds its buttons until then.
type Row = PurchaseRequest & { key: string; saving?: boolean };

export function PurchasesView({ initial, viewerName, canDecide }: { initial: PurchaseRequest[] | null; viewerName: string; canDecide: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState<Row[]>(() => (initial ?? []).map((r) => ({ ...r, key: r.id })));
  const [open, setOpen] = useState(false);

  // No Undo here: no RPC takes a filed request back (AGENTS.md rule 4), so it saves with a done toast only.
  function file(d: Draft) {
    const temp = crypto.randomUUID();
    const row: Row = { ...d, id: temp, key: temp, status: "requested", requestedBy: { id: "", name: viewerName }, requestedAt: new Date().toISOString(), saving: true };
    setOpen(false);
    void write({
      label: `Requested ${formatDollars(d.amountCents)} for ${d.title}`,
      key: `purchase:${temp}`,
      fail: `Could not file ${d.title}`,
      apply: () => setItems((rs) => [row, ...rs]),
      revert: () => setItems((rs) => rs.filter((x) => x.key !== temp)),
      commit: async (id) => {
        const r = await fileRequest(id, d);
        if (r.ok) setItems((rs) => rs.map((x) => (x.key === temp ? { ...x, id, saving: false } : x)));
        return r;
      },
    });
  }

  function decide(r: Row, approve: boolean, reason?: string) {
    const to: PurchaseStatus = approve ? "approved" : "denied";
    const set = (v: Row) => setItems((rs) => rs.map((x) => (x.key === r.key ? v : x)));
    void write({
      label: `${approve ? "Approved" : "Denied"} ${formatDollars(r.amountCents)} for ${r.title}`,
      key: `purchase:${r.key}`,
      fail: `Could not ${approve ? "approve" : "deny"} ${r.title}`,
      apply: () => set({ ...r, status: to, reason, decidedBy: viewerName, decidedAt: new Date().toISOString() }),
      revert: () => set(r),
      commit: () => decideRequest(r.id, approve, reason),
      undoCommit: () => reopenRequest(r.id),
    });
  }

  return (
    <>
      <ViewHeader crumbs={["Purchases"]} />
      <div className="scroll-y flex flex-1 flex-col">
        {initial === null ? (
          <InlineError reason="Could not load purchase requests. Check your connection, then retry." onRetry={() => router.refresh()} className="m-auto p-6" />
        ) : (
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-6">
            {open ? (
              <PurchaseForm onSubmit={file} onCancel={() => setOpen(false)} />
            ) : (
              items.length > 0 && (
                <div className="flex justify-end">
                  <Button variant="primary" size="md" onClick={() => setOpen(true)} className="max-[899px]:h-11 max-[899px]:px-4 max-[899px]:text-[16px]">
                    New request
                  </Button>
                </div>
              )
            )}
            {items.length === 0 ? (
              !open && (
                <Empty action="New request" onAction={() => setOpen(true)}>
                  No purchase requests yet.
                </Empty>
              )
            ) : (
              <ul aria-label="Purchase requests">
                {items.map((r) => (
                  <PurchaseRow key={r.key} r={r} busy={r.saving} canDecide={canDecide} onApprove={() => decide(r, true)} onDeny={(why) => decide(r, false, why)} />
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </>
  );
}
