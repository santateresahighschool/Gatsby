import { getLeaderboard } from "@/db";
import { LeaderboardView } from "@/features/student/leaderboard-view";

export const metadata = { title: "Leaderboard" };

export default async function Page() {
  const { rows, viewerId } = await getLeaderboard();
  return <LeaderboardView rows={rows} viewerId={viewerId} />;
}
