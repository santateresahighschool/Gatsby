import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getKioskCode, getShift, getSignups } from "@/db";
import { requireTeacher } from "@/features/auth/session";
import { KioskView } from "@/features/kiosk/kiosk-view";
import { dayShort, range } from "@/lib/time";

export const metadata = { title: "Kiosk" };

export default async function Page({ params }: { params: Promise<{ shiftId: string }> }) {
  await connection();
  await requireTeacher();
  const { shiftId } = await params;
  const [shift, rows, kiosk] = await Promise.all([getShift(shiftId), getSignups(shiftId), getKioskCode(shiftId)]);
  if (!shift) notFound();
  const confirmed = rows.filter((r) => r.slot === "confirmed");
  return (
    <KioskView
      shiftId={shiftId}
      initial={kiosk}
      title={shift.title}
      when={`${dayShort(shift.date)} · ${range(shift.start, shift.end)} · ${shift.location}`}
      here={confirmed.filter((r) => r.attendance === "here").length}
      out={confirmed.filter((r) => ["review", "present"].includes(r.attendance)).length}
      pending={confirmed.filter((r) => r.attendance === "signed_up").map((r) => r.student.name)}
    />
  );
}
