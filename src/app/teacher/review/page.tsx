import { Suspense } from "react";
import { pendingRequests } from "@/db/review";
import { ReviewView } from "@/features/review/review-view";
import { toRequestRows } from "@/features/review/requests-rules";

export const metadata = { title: "Review" };

// Student requests stream in under the attendance rows the console already has, so the page never waits on them.
export default function Page() {
  const requests = pendingRequests().then(toRequestRows, () => []);
  return (
    <Suspense fallback={null}>
      <ReviewView requests={requests} />
    </Suspense>
  );
}
