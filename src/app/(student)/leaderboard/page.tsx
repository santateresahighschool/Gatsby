import { redirect } from "next/navigation";
import { getLeaderboard } from "@/db";
import { getMyFlags } from "@/db/settings";
import { isFeatureOn } from "@/features/settings/registry";
import { LeaderboardView } from "@/features/student/leaderboard-view";

export const metadata = { title: "Leaderboard" };

export default async function Page() {
  // Flags are cached with the layout's read; the board starts alongside so a visible page waits on one round trip, not two.
  const board = getLeaderboard();
  board.catch(() => {});
  if (!isFeatureOn((await getMyFlags())["feature.leaderboard"])) redirect("/shifts");
  const { rows, viewerId, goal, term } = await board;
  return <LeaderboardView rows={rows} viewerId={viewerId} goal={goal} term={term} />;
}
