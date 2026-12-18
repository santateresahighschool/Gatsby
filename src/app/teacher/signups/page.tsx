import { Suspense } from "react";
import { SignupsView } from "@/features/signups/signups-view";

export const metadata = { title: "Signups" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SignupsView />
    </Suspense>
  );
}
