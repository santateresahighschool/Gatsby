import { listJoinLinks, listPendingMembers } from "@/db/join";
import { getSettingsUsage } from "@/db/settings";
import { SettingsView } from "@/features/settings/settings-view";

export const metadata = { title: "Settings" };

export default async function Page() {
  const [usage, links, pending] = await Promise.all([getSettingsUsage(), listJoinLinks(), listPendingMembers()]);
  return <SettingsView usage={usage} links={links} pending={pending} />;
}
