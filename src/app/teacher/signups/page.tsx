import { Suspense } from "react";
import { PageLoader } from "@/ui/mark-loader";
import { SignupsView } from "@/features/signups/signups-view";

export const metadata = { title: "Signups" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <SignupsView />
    </Suspense>
  );
}
