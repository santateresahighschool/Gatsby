import { Suspense } from "react";
import { listGroups } from "@/db/groups";
import { listStaff } from "@/db/people";
import { StudentsView } from "@/features/students/students-view";

export const metadata = { title: "People" };

export default async function Page() {
  const [staff, groups] = await Promise.all([listStaff(), listGroups()]);
  return (
    <Suspense fallback={null}>
      <StudentsView staff={staff} groups={groups} />
    </Suspense>
  );
}
