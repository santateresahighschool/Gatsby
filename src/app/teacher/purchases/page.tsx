import { listPurchaseRequests } from "@/db/purchases";
import { requireTeacher } from "@/features/auth/session";
import { PurchasesView } from "@/features/purchases/purchases-view";

export const metadata = { title: "Purchases" };

// Gated here as well as in the layout, which a client navigation does not re-run. A failed read renders as an error with Retry, never as an empty list.
export default async function Page() {
  const me = await requireTeacher();
  const list = await listPurchaseRequests().catch(() => null);
  return <PurchasesView initial={list} viewerName={me.full_name} canDecide={me.is_admin} />;
}
