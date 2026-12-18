import { Suspense } from "react";
import { PageLoader } from "@/ui/mark-loader";
import { ReviewView } from "@/features/review/review-view";

export const metadata = { title: "Review" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ReviewView />
    </Suspense>
  );
}
