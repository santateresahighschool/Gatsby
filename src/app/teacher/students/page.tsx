import { Suspense } from "react";
import { listStaff } from "@/db/people";
import { StudentsView } from "@/features/students/students-view";

export const metadata = { title: "People" };

export default async function Page() {
  return (
    <Suspense fallback={null}>
      <StudentsView staff={await listStaff()} />
    </Suspense>
  );
}
