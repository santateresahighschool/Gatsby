import { notFound } from "next/navigation";
import { getStudent } from "@/db";
import { StudentDetail } from "@/features/students/student-detail";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const s = await getStudent((await params).id);
  return { title: s?.name ?? "Student" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getStudent(id);
  if (!s) notFound();
  return <StudentDetail id={s.id} name={s.name} term={s.term} termStart={s.termStart} terms={s.terms} ledger={s.ledger} />;
}
