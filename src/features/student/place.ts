// The one muted line that says where a student sits: school, class period and groups, whichever exist.
export function placeLine({ school, period, groups }: { school: string; period: number | null | undefined; groups: string[] }): string {
  return [school.trim(), period == null ? "" : `Period ${period}`, groups.map((g) => g.trim()).filter(Boolean).join(", ")].filter(Boolean).join(" · ");
}
