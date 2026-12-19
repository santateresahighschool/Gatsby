// What a join tap still needs, as the field to point at first: the name, then the grade (students only). Null means ready.
export function missing(who: string, needsGrade: boolean, grade: number | null, member: boolean): "name" | "grade" | null {
  if (!member && who.trim().replace(/\s+/g, " ").length < 2) return "name";
  if (needsGrade && grade === null) return "grade";
  return null;
}
