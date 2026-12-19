import { createClient } from "@/lib/supabase/server";

// The school's offered grades are enforced in the database.
export async function setStudentGrade(personId: string, grade: number): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_student_grade", { p_person_id: personId, p_grade: grade });
  if (error) throw new Error(error.message);
}
