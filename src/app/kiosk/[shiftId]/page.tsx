import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { connection } from "next/server";
import { getShift, getTimezone, kioskPinIsSet } from "@/db";
import { requireTeacher } from "@/features/auth/session";
import { KioskPinSetup } from "@/features/kiosk/kiosk-pin-setup";
import { KioskView } from "@/features/kiosk/kiosk-view";
import { isShiftId } from "@/features/kiosk/shift-id";
import { kioskLive } from "@/features/kiosk/state";
import { dayShort, nowIn, range } from "@/lib/time";

export const metadata = { title: "Kiosk" };

// The QR points at wherever this screen is served, unless NEXT_PUBLIC_SITE_URL pins it.
async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return "http://localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
}

export default async function Page({ params, searchParams }: { params: Promise<{ shiftId: string }>; searchParams: Promise<{ window?: string }> }) {
  await connection();
  await requireTeacher();
  const [{ shiftId }, { window: popup }] = await Promise.all([params, searchParams]);
  if (!isShiftId(shiftId)) notFound();
  // The codes are asked for alongside the shift, but a bad id is a 404 before kiosk_codes' shift_not_found can surface.
  const live = kioskLive(shiftId);
  live.catch(() => {}); // awaited below once the shift is known to exist
  const [shift, origin, pinSet, tz] = await Promise.all([getShift(shiftId), siteOrigin(), kioskPinIsSet(), getTimezone()]);
  if (!shift?.qr) notFound();
  if (!pinSet) return <KioskPinSetup />;
  return (
    <KioskView
      shiftId={shiftId}
      origin={origin}
      initial={await live}
      popup={popup === "1"}
      today={shift.date === nowIn(tz).date}
      title={shift.title}
      when={`${dayShort(shift.date)} · ${range(shift.start, shift.end).replaceAll(" ", "\u00a0")} · ${shift.location}`}
    />
  );
}
