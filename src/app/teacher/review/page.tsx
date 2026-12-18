import { Suspense } from "react";
import { ReviewView } from "@/features/review/review-view";

export const metadata = { title: "Review" };

export default function Page() {
  return (
    <Suspense>
      <ReviewView />
    </Suspense>
  );
}
