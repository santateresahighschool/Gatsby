"use server";

import { revalidatePath } from "next/cache";
import type { Result } from "@/db/core";
import { decidePurchase, reopenPurchase, requestPurchase, type PurchaseDraft } from "@/db/purchases";
import { ERRORS } from "@/lib/errors";

type Row = { id: string; status: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Refuses a malformed id before any request, runs the db command, and refreshes the one list that changed.
async function run(id: string, go: () => Promise<Result<Row>>): Promise<Result<Row>> {
  if (!UUID.test(id)) return { ok: false, code: "purchase_not_found", error: ERRORS.purchase_not_found };
  const r = await go();
  if (r.ok) revalidatePath("/teacher/purchases");
  return r;
}

export async function fileRequest(id: string, draft: PurchaseDraft): Promise<Result<Row>> {
  return run(id, () => requestPurchase(id, draft));
}

export async function decideRequest(id: string, approve: boolean, reason?: string): Promise<Result<Row>> {
  return run(id, () => decidePurchase(id, approve, reason));
}

export async function reopenRequest(id: string): Promise<Result<Row>> {
  return run(id, () => reopenPurchase(id));
}
