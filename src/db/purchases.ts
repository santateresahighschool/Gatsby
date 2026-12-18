import "server-only";
import { createClient } from "@/lib/supabase/server";
import { call, page, rows } from "./core";
import type { PurchaseRequest, PurchaseStatus } from "./types";

export type PurchaseDraft = { title: string; amountCents: number; account: string; note?: string };

const COLS =
  "id, title, amount_cents, account, note, status, reason, created_at, decided_at, requester:people!purchase_requests_requested_by_fkey(id, full_name), decider:people!purchase_requests_decided_by_fkey(full_name)";

// Newest first; `before` is the created_at of the last row already shown.
export async function listPurchaseRequests({ before, limit }: { before?: string; limit?: number } = {}): Promise<PurchaseRequest[]> {
  const supabase = await createClient();
  let q = supabase.from("purchase_requests").select(COLS).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(page(limit));
  if (before) q = q.lt("created_at", before);
  return rows(await q).map((r) => ({
    id: r.id,
    title: r.title,
    amountCents: r.amount_cents,
    account: r.account,
    note: r.note ?? undefined,
    status: r.status as PurchaseStatus,
    requestedBy: { id: r.requester?.id ?? "", name: r.requester?.full_name ?? "Someone" },
    requestedAt: r.created_at,
    decidedBy: r.decider?.full_name ?? undefined,
    decidedAt: r.decided_at ?? undefined,
    reason: r.reason ?? undefined,
  }));
}

type Row = { id: string; status: PurchaseStatus };

export const requestPurchase = (id: string, d: PurchaseDraft) =>
  call<Row>("request_purchase", { p_id: id, p_title: d.title, p_amount_cents: d.amountCents, p_account: d.account, p_note: d.note });

export const decidePurchase = (id: string, approve: boolean, reason?: string) => call<Row>("decide_purchase", { p_id: id, p_approve: approve, p_reason: reason });

export const reopenPurchase = (id: string) => call<Row>("reopen_purchase", { p_id: id });
