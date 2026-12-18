import { Suspense } from "react";
import { PageLoader } from "@/ui/mark-loader";
import { StudentsView } from "@/features/students/students-view";

export const metadata = { title: "Students" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StudentsView />
    </Suspense>
  );
}
