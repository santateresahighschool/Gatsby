import { quota } from "@/features/paper/actions";
import { PaperView } from "@/features/paper/paper-view";

export const metadata = { title: "Paper" };

export default async function Page() {
  return <PaperView initialLeft={await quota()} />;
}
