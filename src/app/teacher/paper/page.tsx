import { requireTeacher } from "@/features/auth/session";
import { quota } from "@/features/paper/actions";
import { PaperView } from "@/features/paper/paper-view";

export const metadata = { title: "Paper" };

// Gated here as well as in the layout, which a client navigation does not re-run: scanning is for admins only,
// the same check every paper_* RPC makes.
export default async function Page() {
  await requireTeacher();
  return <PaperView initialLeft={await quota()} />;
}
