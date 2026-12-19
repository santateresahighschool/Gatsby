// What the palette searches beyond the pages: every setting from the one registry, and the docs. Pure, so a test can hold it.
// Takes the registry as an argument because node's test runner cannot resolve the registry's alias imports from here.

type Entry = { id: string; kind: string; label: string; section: string; keywords: readonly string[]; href?: string; feature?: string; hidden?: boolean };

export type SettingHit = { id: string; label: string; section: string; value: string; href: string };

// A setting becomes a palette row that jumps to its own row on the Settings page, which lights it (the #id hash).
export function settingHits(entries: readonly Entry[], featureOn: (f: string) => boolean): SettingHit[] {
  return entries
    .filter((e) => e.kind === "setting" && !e.hidden && (!e.feature || featureOn(e.feature)))
    .map((e) => ({ id: e.id, label: e.label, section: e.section, value: `setting ${e.label} ${e.section} ${e.keywords.join(" ")}`, href: `/teacher/settings#${e.id}` }));
}

// The words that find a page: its own name plus the registry's synonyms for it, so "students" and "roster" find People.
export function pageWords(entries: readonly Entry[], href: string): string {
  const e = entries.find((x) => x.kind === "page" && x.href === href);
  return e ? [e.label, ...e.keywords].join(" ").toLowerCase() : "";
}
