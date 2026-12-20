import { createClient } from "@/lib/supabase/server";
import type { StaffRow } from "./types";

// The school's offered grades are enforced in the database.
export async function setStudentGrade(personId: string, grade: number): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_student_grade", { p_person_id: personId, p_grade: grade });
  if (error) throw new Error(error.message);
}

export async function setStudentName(personId: string, name: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_student_name", { p_person_id: personId, p_name: name });
  if (error) throw new Error(error.message);
  return data;
}

// The school's staff for the People page, by name. RLS keeps it to the caller's school.
export async function listStaff(): Promise<StaffRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .select("id, full_name, email, status, is_admin, auth_user_id")
    .eq("role", "staff")
    .neq("status", "disabled")
    .order("full_name")
    .limit(200);
  if (error) throw new Error("staff list failed");
  return data.map((p) => ({
    id: p.id,
    name: p.full_name,
    email: p.email,
    state: p.status === "pending" ? "waiting" : p.is_admin ? "admin" : p.auth_user_id ? "joined" : "listed",
  }));
}
