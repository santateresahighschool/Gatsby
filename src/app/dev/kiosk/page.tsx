import { notFound } from "next/navigation";
import { kioskFixture } from "@/features/home/console-fixture";
import { KioskView } from "@/features/kiosk/kiosk-view";

export const dynamic = "force-dynamic";

// The real kiosk screen over made-up data, for the front page picture. Never served in production.
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <KioskView {...kioskFixture} />;
}
