import { Suspense } from "react";
import { StudentsView } from "@/features/students/students-view";

export const metadata = { title: "Students" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <StudentsView />
    </Suspense>
  );
}
