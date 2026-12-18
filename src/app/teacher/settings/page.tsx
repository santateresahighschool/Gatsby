import { getSettingsUsage } from "@/db/settings";
import { SettingsView } from "@/features/settings/settings-view";

export const metadata = { title: "Settings" };

export default async function Page() {
  const usage = await getSettingsUsage();
  return <SettingsView usage={usage} />;
}
