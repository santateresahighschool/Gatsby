import { requireTeacher } from "@/features/auth/session";
import { getCanvasConnection } from "@/db/school-canvas";
import { ImportView } from "@/features/students/import-view";

export const metadata = { title: "Import roster" };

// Gated here as well as in the layout, which a client navigation does not re-run: importing is for admins only,
// the same check every roster_import RPC makes.
export default async function Page() {
  await requireTeacher();
  const canvas = await getCanvasConnection();
  return <ImportView canvas={canvas?.course_name ?? null} />;
}
