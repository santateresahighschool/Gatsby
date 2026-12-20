import { Suspense } from "react";
import { getSchool } from "@/db";
import { listGroups } from "@/db/groups";
import { listJoinLinks } from "@/db/join";
import { listStaff } from "@/db/people";
import { getMe } from "@/features/auth/session";
import { StudentsView } from "@/features/students/students-view";

export const metadata = { title: "People" };

export default async function Page() {
  // The join link is admin work, so only an admin pays for the read and sees the button.
  const admin = (await getMe())?.person.is_admin;
  const [staff, groups, links, school] = await Promise.all([listStaff(), listGroups(), admin ? listJoinLinks() : [], getSchool()]);
  return (
    <Suspense fallback={null}>
      <StudentsView staff={staff} groups={groups} studentToken={links.find((l) => l.kind === "student")?.token} term={school.term} />
    </Suspense>
  );
}
