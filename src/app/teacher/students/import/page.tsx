import { requireTeacher } from "@/features/auth/session";
import { getCanvasConnection } from "@/db/school-canvas";
import { ImportView } from "@/features/students/import-view";

export const metadata = { title: "Import roster" };

// Gated here as well as in the layout, which a client navigation does not re-run: importing is for admins only,
// the same check every roster_import RPC makes. ?as=staff fills the Staff tab through the same screen (ADR 0075).
export default async function Page({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  await requireTeacher();
  const staff = (await searchParams).as === "staff";
  const canvas = staff ? null : await getCanvasConnection();
  return <ImportView staff={staff} canvas={canvas?.course_name ?? null} />;
}
