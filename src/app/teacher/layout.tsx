import type { Metadata } from "next";
import { getSchool, getShifts, getSignups, getStudents } from "@/db";
import { requireTeacher } from "@/features/auth/session";
import { TeacherShell } from "@/features/teacher/shell";

export const metadata: Metadata = { title: { default: "Teacher", template: "%s · Gatsby" } };

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  await requireTeacher();
  const [school, shifts, signups, students] = await Promise.all([getSchool(), getShifts(), getSignups(), getStudents()]);
  return (
    <TeacherShell clubName={school.name} goal={school.hoursGoal} shifts={shifts} signups={signups} students={students}>
      {children}
    </TeacherShell>
  );
}
