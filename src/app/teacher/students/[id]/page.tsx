import { notFound } from "next/navigation";
import { getSchool, getStudent, getStudents } from "@/db";
import { StudentDetail } from "@/features/students/student-detail";

export async function generateStaticParams() {
  return (await getStudents()).map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const s = await getStudent((await params).id);
  return { title: s?.name ?? "Student" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getStudent(id);
  if (!s) notFound();
  const { term } = await getSchool();
  return <StudentDetail id={s.id} name={s.name} term={term} ledger={s.ledger} />;
}
