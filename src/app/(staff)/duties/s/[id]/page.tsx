import Link from "next/link";
import { getStaffShift } from "@/db";
import { Header } from "@/features/student/header";
import { OpenView } from "@/features/staff/open-view";

export const metadata = { title: "Duty" };

// A shared link to one shift. Student shifts never show a Claim here (what-if row 13).
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const shift = await getStaffShift((await params).id);
  if (shift && shift !== "students") return <OpenView shifts={[shift]} title="Duty" />;
  return (
    <>
      <Header title="Duty" />
      <div className="px-5 pt-12">
        <p className="text-ink-2">{shift === "students" ? "This one is for students." : "This shift is gone or already started."}</p>
        <Link href="/duties/open" className="mt-4 inline-flex h-[52px] items-center rounded-sheet bg-accent px-5 font-medium text-white">
          See Open
        </Link>
      </div>
    </>
  );
}
