import { redirect } from "next/navigation";
import { getLeaderboard } from "@/db";
import { getMyFlags } from "@/db/settings";
import { isFeatureOn } from "@/features/settings/registry";
import { LeaderboardView } from "@/features/student/leaderboard-view";

export const metadata = { title: "Leaderboard" };

export default async function Page() {
  if (!isFeatureOn((await getMyFlags())["feature.leaderboard"])) redirect("/shifts");
  const { rows, viewerId } = await getLeaderboard();
  return <LeaderboardView rows={rows} viewerId={viewerId} />;
}
