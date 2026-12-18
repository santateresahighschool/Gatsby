import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { connection } from "next/server";
import { getKioskCode, getShift, kioskPinIsSet } from "@/db";
import { requireTeacher } from "@/features/auth/session";
import { KioskPinSetup } from "@/features/kiosk/kiosk-pin-setup";
import { KioskView } from "@/features/kiosk/kiosk-view";
import { kioskCounts } from "@/features/kiosk/state";
import { dayShort, range } from "@/lib/time";

export const metadata = { title: "Kiosk" };

// The QR points at wherever this screen is served, unless NEXT_PUBLIC_SITE_URL pins it.
async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return "http://localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
}

export default async function Page({ params }: { params: Promise<{ shiftId: string }> }) {
  await connection();
  await requireTeacher();
  const { shiftId } = await params;
  // The code is asked for alongside the shift, but a bad id is a 404 before kiosk_code's shift_not_found can surface.
  const code = getKioskCode(shiftId);
  code.catch(() => {});
  const [shift, counts, origin, pinSet] = await Promise.all([getShift(shiftId), kioskCounts(shiftId), siteOrigin(), kioskPinIsSet()]);
  if (!shift?.qr) notFound();
  if (!pinSet) return <KioskPinSetup />;
  const kiosk = await code;
  return (
    <KioskView
      shiftId={shiftId}
      origin={origin}
      initial={kiosk}
      title={shift.title}
      when={`${dayShort(shift.date)} · ${range(shift.start, shift.end)} · ${shift.location}`}
      {...counts}
    />
  );
}
