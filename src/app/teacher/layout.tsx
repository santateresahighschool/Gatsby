import type { Metadata } from "next";
import { getSchool, getShifts, getSignups, getStudents } from "@/db";
import { getSettings } from "@/db/settings";
import { requireTeacher } from "@/features/auth/session";
import { FlagsProvider } from "@/features/settings/use-flags";
import { TeacherShell } from "@/features/teacher/shell";

export const metadata: Metadata = { title: { default: "Teacher", template: "%s · Gatsby" } };

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  await requireTeacher();
  const [school, shifts, signups, students, settings] = await Promise.all([getSchool(), getShifts(), getSignups(), getStudents(), getSettings()]);
  return (
    <FlagsProvider initial={settings} canWrite>
      <TeacherShell clubName={school.name} goal={school.hoursGoal} shifts={shifts} signups={signups} students={students}>
        {children}
      </TeacherShell>
    </FlagsProvider>
  );
}
