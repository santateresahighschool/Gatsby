import { listJoinLinks, listPendingMembers } from "@/db/join";
import { getSchoolProfile } from "@/db/schools";
import { getSettingsUsage } from "@/db/settings";
import { SettingsView } from "@/features/settings/settings-view";

export const metadata = { title: "Settings" };

export default async function Page() {
  const [usage, links, pending, school] = await Promise.all([getSettingsUsage(), listJoinLinks(), listPendingMembers(), getSchoolProfile()]);
  return <SettingsView usage={usage} links={links} pending={pending} school={school} />;
}
