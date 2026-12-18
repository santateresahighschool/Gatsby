import { notFound } from "next/navigation";
import { fixtureTz, kioskFixture } from "@/features/home/console-fixture";
import { KioskPicker } from "@/features/kiosk/kiosk-picker";
import { KioskView } from "@/features/kiosk/kiosk-view";
import { nowIn } from "@/lib/time";

export const dynamic = "force-dynamic";

const ahead = [
  { id: "a", title: "Basketball concessions", date: nowIn(fixtureTz).date, start: "17:30", end: "19:00", location: "Gym" },
  { id: "b", title: "Library shelving", date: "2026-12-21", start: "06:45", end: "08:00", location: "Library" },
];

// The real kiosk screen over made-up data, for the front page picture; ?picker=1 or ?picker=0 shows the picker full or empty.
// Never served in production.
export default async function Page({ searchParams }: { searchParams: Promise<{ picker?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { picker } = await searchParams;
  if (picker) return <KioskPicker shifts={picker === "1" ? ahead : []} tz={fixtureTz} />;
  return <KioskView {...kioskFixture} />;
}
