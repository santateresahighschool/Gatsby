import { listJoinLinks, listPendingMembers } from "@/db/join";
import { getCanvasConnection } from "@/db/school-canvas";
import { getMe } from "@/features/auth/session";
import { getSchoolProfile } from "@/db/schools";
import { getSettingsUsage } from "@/db/settings";
import { CanvasRow } from "@/features/onboarding/canvas-row";
import { SettingsView } from "@/features/settings/settings-view";

export const metadata = { title: "Settings" };

export default async function Page() {
  const me = await getMe();
  const [usage, links, pending, school, canvas] = await Promise.all([getSettingsUsage(), listJoinLinks(), listPendingMembers(), getSchoolProfile(), getCanvasConnection()]);
  return <SettingsView usage={usage} links={links} pending={pending} school={school} canvas={me?.person.is_admin ? <CanvasRow courseName={canvas?.course_name ?? null} /> : null} />;
}
