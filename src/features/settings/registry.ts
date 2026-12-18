// The one list of everything a teacher can change or open (ADR 0025). The Settings page renders it,
// Cmd-K searches it, Jev reads the `intent` lines, and scripts/check-settings.mjs holds it equal to
// the SQL allowlist in supabase/migrations/20261222100000_school_settings.sql.
//
// Keep this file free of runtime imports and enums: `node` loads it directly (type stripping) for the
// CI check, the tests and the Jev route.

export type Json = string | number | boolean | null | readonly Json[] | { readonly [k: string]: Json };

export type Scope = "admin" | "settings" | "hours" | "shifts" | "people" | "texts" | "canvas" | "kiosk";
export type Section = "Features" | "Hours" | "Texts" | "Canvas" | "School" | "People and access" | "Go to" | "Create";
export type ActionRun = "open-create";

export type FeatureId =
  | "kiosk"
  | "leaderboard"
  | "ranks_to_students"
  | "behind_pace"
  | "hour_requests"
  | "waitlist"
  | "recurring"
  | "texts"
  | "canvas_sync"
  | "staff"
  | "officers";

export type Control =
  | { readonly type: "toggle" }
  | { readonly type: "number"; readonly min: number; readonly max: number; readonly step: number; readonly unit: "h" | "min" | "pts"; readonly int?: boolean }
  | { readonly type: "select"; readonly options: readonly { readonly value: string; readonly label: string }[] }
  | { readonly type: "time"; readonly min: number; readonly max: number }
  | { readonly type: "readonly" };

type Base = {
  readonly id: string; // stable forever: URLs, the SQL allowlist, Jev criteria, the change log
  readonly label: string; // what the row says, 1 to 4 words
  readonly section: Section;
  readonly keywords: readonly string[]; // synonyms a teacher might type
  readonly intent: string; // one plain sentence for Jev, written as what a teacher wants
  readonly scope: Scope;
  readonly feature?: FeatureId; // hidden everywhere when this feature is off
  readonly hidden?: boolean; // search-only: the Settings page shows it only when targeted by hash
};

export type SettingEntry = Base & {
  readonly kind: "setting";
  readonly store: { readonly column: string } | { readonly json: string };
  readonly default: Json; // for a readonly row, the value shown
  readonly control: Control;
  readonly dependsOn?: FeatureId; // dims the row while that feature is off, never hides it
};
export type ActionEntry = Base & { readonly kind: "action"; readonly run: ActionRun; readonly params?: readonly ("person" | "category" | "hours")[] };
export type PageEntry = Base & { readonly kind: "page"; readonly href: string };
export type Entry = SettingEntry | ActionEntry | PageEntry;

const on = { type: "toggle" } as const;

export const REGISTRY = [
  // Features: off hides the surface and never deletes data.
  {
    id: "feature.kiosk", kind: "setting", label: "Kiosk", section: "Features", scope: "kiosk",
    keywords: ["ipad", "check-in screen", "qr", "scan", "door"],
    intent: "Turn the check-in kiosk on or off, for when I do not use an iPad or a check-in screen at the door.",
    store: { json: "feature.kiosk" }, default: true, control: on,
  },
  {
    id: "feature.leaderboard", kind: "setting", label: "Leaderboard", section: "Features", scope: "settings",
    keywords: ["ranking", "top students", "scoreboard", "who is first", "competition"],
    intent: "Show or hide the student leaderboard and choose whether it covers the whole roster or only the student's grade.",
    store: { json: "feature.leaderboard" }, default: "roster",
    control: { type: "select", options: [{ value: "roster", label: "Roster" }, { value: "grade", label: "Grade" }, { value: "off", label: "Off" }] },
  },
  {
    id: "feature.ranks_to_students", kind: "setting", label: "Rank numbers", section: "Features", scope: "settings",
    keywords: ["place", "number one", "#1", "standing", "who is winning"],
    intent: "Stop students from seeing what place they are in, so they see hours but no rank number.",
    store: { json: "feature.ranks_to_students" }, default: true, control: on,
  },
  {
    id: "feature.behind_pace", kind: "setting", label: "Behind pace", section: "Features", scope: "settings",
    keywords: ["pace", "falling behind", "chart", "on track", "at risk"],
    intent: "Show or hide the view that lists students who are behind pace for the hours goal.",
    store: { json: "feature.behind_pace" }, default: true, control: on,
  },
  {
    id: "feature.hour_requests", kind: "setting", label: "Hour requests", section: "Features", scope: "settings",
    keywords: ["log hours", "this is wrong", "dispute", "claim hours", "submit hours"],
    intent: "Let students log hours themselves or dispute a result, or turn that off so only I change hours.",
    store: { json: "feature.hour_requests" }, default: true, control: on,
  },
  {
    id: "feature.waitlist", kind: "setting", label: "Waitlist", section: "Features", scope: "settings",
    keywords: ["full shifts", "join waitlist", "queue", "overflow", "wait list"],
    intent: "Let students join a waitlist when a shift is full, or just show the shift as full.",
    store: { json: "feature.waitlist" }, default: true, control: on,
  },
  {
    id: "feature.recurring", kind: "setting", label: "Repeating shifts", section: "Features", scope: "shifts",
    keywords: ["recurring", "series", "weekly", "repeat", "every tuesday"],
    intent: "Turn the option to repeat a shift weekly on or off when I create shifts.",
    store: { json: "feature.recurring" }, default: true, control: on,
  },
  {
    id: "feature.texts", kind: "setting", label: "Texts", section: "Features", scope: "texts",
    keywords: ["sms", "text messages", "reminders", "stop texting", "notifications", "messages"],
    intent: "Turn all text message reminders to students on or off, for when I do not want anyone texted.",
    store: { json: "feature.texts" }, default: true, control: on,
  },
  {
    id: "feature.canvas_sync", kind: "setting", label: "Canvas sync", section: "Features", scope: "canvas",
    keywords: ["grades", "gradebook", "push", "assignment", "lms"],
    intent: "Pause or resume sending hours to the Canvas gradebook.",
    store: { json: "feature.canvas_sync" }, default: false, control: on,
  },
  {
    id: "feature.staff", kind: "setting", label: "Staff signups", section: "Features", scope: "settings",
    keywords: ["teachers", "stipend", "staff hours", "adults", "employees"],
    intent: "Show or hide staff signups, stipend blocks and the staff filter when I only run student hours.",
    store: { json: "feature.staff" }, default: true, control: on,
  },
  {
    id: "feature.officers", kind: "setting", label: "Officers", section: "Features", scope: "settings",
    keywords: ["asb officers", "badge", "officer only", "leadership", "council"],
    intent: "Show or hide the officer badge and shifts that only officers can take.",
    store: { json: "feature.officers" }, default: true, control: on,
  },

  // Hours
  {
    id: "school.hours_goal", kind: "setting", label: "Hours goal", section: "Hours", scope: "hours",
    keywords: ["goal", "target", "required hours", "quota", "how many hours"],
    intent: "Change how many hours each student needs to reach this term.",
    store: { column: "hours_goal" }, default: 25, control: { type: "number", min: 1, max: 200, step: 1, unit: "h" },
  },
  {
    id: "school.checkin_opens_minutes", kind: "setting", label: "Check-in opens", section: "Hours", scope: "hours",
    keywords: ["early", "check in window", "arrive early", "before start", "scan window"],
    intent: "Change how many minutes before a shift starts that students can check in.",
    store: { column: "checkin_opens_minutes" }, default: 15, control: { type: "number", min: 0, max: 120, step: 5, unit: "min", int: true },
  },
  {
    id: "shift.close_minutes_before", kind: "setting", label: "Signups close", section: "Hours", scope: "shifts",
    keywords: ["deadline", "cutoff", "stop signups", "last chance", "close early"],
    intent: "Change how many minutes before a shift starts that signups close, for new shifts.",
    store: { json: "shift.close_minutes_before" }, default: 0, control: { type: "number", min: 0, max: 240, step: 5, unit: "min", int: true },
  },
  {
    id: "event.credit_rule", kind: "setting", label: "Credit rule", section: "Hours", scope: "hours",
    keywords: ["fixed hours", "actual time", "how hours are counted", "credit", "scheduled hours"],
    intent: "Choose whether new events give a fixed number of hours or the hours a student actually stayed.",
    store: { json: "event.credit_rule" }, default: "fixed",
    control: { type: "select", options: [{ value: "fixed", label: "Fixed" }, { value: "actual", label: "Actual" }] },
  },
  {
    id: "event.fixed_hours", kind: "setting", label: "Fixed hours", section: "Hours", scope: "hours",
    keywords: ["default hours", "hours per event", "credit amount", "flat hours"],
    intent: "Change the number of hours a new event gives by default.",
    store: { json: "event.fixed_hours" }, default: 2, control: { type: "number", min: 0.25, max: 24, step: 0.25, unit: "h" },
  },
  {
    id: "review.auto_present_clean", kind: "setting", label: "Skip clean check-ins", section: "Hours", scope: "hours",
    keywords: ["auto approve", "auto present", "skip review", "automatic", "clean"],
    intent: "Automatically mark students present when they checked in and out cleanly, so they skip my review queue.",
    store: { json: "review.auto_present_clean" }, default: false, control: on,
  },

  // Texts: dimmed, never hidden, while Texts are off.
  {
    id: "school.reminder_hour", kind: "setting", label: "Reminder time", section: "Texts", scope: "texts", dependsOn: "texts",
    keywords: ["remind earlier", "remind later", "evening", "what time texts go out", "day before"],
    intent: "Change what time of day the night-before reminder texts go out, for example earlier because students forget.",
    store: { column: "reminder_hour" }, default: 18, control: { type: "time", min: 8, max: 20 },
  },
  {
    id: "texts.short_notice_minutes", kind: "setting", label: "Short notice", section: "Texts", scope: "texts", dependsOn: "texts",
    keywords: ["last minute", "just before", "heads up", "second reminder", "soon"],
    intent: "Change how many minutes before a shift the last-minute reminder text goes out.",
    store: { json: "texts.short_notice_minutes" }, default: 30, control: { type: "number", min: 5, max: 240, step: 5, unit: "min", int: true },
  },
  {
    id: "texts.quiet_hours", kind: "setting", label: "Quiet hours", section: "Texts", scope: "texts", dependsOn: "texts",
    keywords: ["too late", "night", "stop texting late", "do not disturb", "morning"],
    intent: "See the hours of the day when no texts are sent, such as at night.",
    store: { json: "texts.quiet_hours" }, default: "8 AM to 9 PM", control: { type: "readonly" },
  },
  {
    id: "school.promotion_cutoff_minutes", kind: "setting", label: "Waitlist cutoff", section: "Texts", scope: "texts", dependsOn: "texts",
    keywords: ["promote", "too late to move up", "waitlist promotion", "spot opened", "cutoff"],
    intent: "Change how close to the start of a shift a waitlisted student can still be moved up and texted.",
    store: { column: "promotion_cutoff_minutes" }, default: 120, control: { type: "number", min: 0, max: 1440, step: 15, unit: "min", int: true },
  },

  // Canvas
  {
    id: "canvas.course", kind: "setting", label: "Canvas course", section: "Canvas", scope: "canvas",
    keywords: ["course id", "class", "lms", "gradebook"],
    intent: "See which Canvas course the hours are sent to.",
    store: { json: "canvas.course" }, default: "118497", control: { type: "readonly" },
  },
  {
    id: "canvas.points_possible", kind: "setting", label: "Points possible", section: "Canvas", scope: "canvas",
    keywords: ["out of", "assignment points", "max points", "grade scale", "score"],
    intent: "Change how many points the Canvas hours assignment is worth.",
    store: { json: "canvas.points_possible" }, default: 20, control: { type: "number", min: 1, max: 1000, step: 1, unit: "pts" },
  },

  // School
  {
    id: "school.timezone", kind: "setting", label: "Time zone", section: "School", scope: "admin",
    keywords: ["pacific", "clock", "time", "pt", "change time zone", "school name", "rename school", "move timezone"],
    intent: "Change the school's name or which time zone it runs on.",
    store: { json: "school.timezone" }, default: "Pacific", control: { type: "readonly" },
  },

  // Go to
  { id: "go.today", kind: "page", label: "Today", section: "Go to", scope: "admin", href: "/teacher", keywords: ["home", "live", "now", "dashboard"], intent: "Open today's shifts and who is here right now." },
  { id: "go.review", kind: "page", label: "Review", section: "Go to", scope: "hours", href: "/teacher/review", keywords: ["approve", "hours", "inbox", "attendance", "queue"], intent: "Open the queue where I approve or reject hours." },
  { id: "go.signups", kind: "page", label: "Signups", section: "Go to", scope: "shifts", href: "/teacher/signups", keywords: ["roster", "who signed up", "missing check-out", "attendees"], intent: "Open every signup and see who is signed up for what." },
  { id: "go.calendar", kind: "page", label: "Calendar", section: "Go to", scope: "shifts", href: "/teacher/calendar", keywords: ["schedule", "week", "month", "shifts", "events"], intent: "Open the calendar of shifts and events." },
  { id: "go.students", kind: "page", label: "Students", section: "Go to", scope: "people", href: "/teacher/students", keywords: ["people", "roster", "hours", "grades", "find student"], intent: "Open the student list with their hours." },
  { id: "go.settings", kind: "page", label: "Settings", section: "Go to", scope: "settings", href: "/teacher/settings", keywords: ["preferences", "options", "configure", "toggles"], intent: "Open settings to change how Gatsby works." },
  { id: "go.kiosk", kind: "page", label: "Kiosk", section: "Go to", scope: "kiosk", feature: "kiosk", href: "/kiosk", keywords: ["ipad", "check-in screen", "qr", "open kiosk"], intent: "Open the check-in kiosk screen to put on an iPad at the door." },

  // Create
  { id: "create.shift", kind: "action", label: "New shift", section: "Create", scope: "shifts", run: "open-create", keywords: ["create", "add event", "schedule", "new event", "make shift"], intent: "Create a new shift or event for students to sign up for." },
] as const satisfies readonly Entry[];

export type RegistryEntry = (typeof REGISTRY)[number];
export type SettingId = Extract<RegistryEntry, { kind: "setting" }>["id"];

// A short stable hash of what Jev sees, so edited intents never return a stale cached answer.
function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
export const REGISTRY_VERSION = fnv1a(REGISTRY.map((e) => e.id + e.intent).join("\n"));

export const FEATURE_IDS: readonly FeatureId[] = [
  "kiosk", "leaderboard", "ranks_to_students", "behind_pace", "hour_requests", "waitlist", "recurring", "texts", "canvas_sync", "staff", "officers",
];
export const featureKey = (f: FeatureId) => `feature.${f}`;

// What a dimmed row says when the feature it depends on is off.
export const OFF_NOTE: Partial<Record<FeatureId, string>> = { texts: "Texts are off", canvas_sync: "Canvas sync is off" };

export const SETTINGS: readonly SettingEntry[] = REGISTRY.filter((e): e is Extract<RegistryEntry, { kind: "setting" }> => e.kind === "setting");
const byId = new Map<string, Entry>(REGISTRY.map((e) => [e.id, e]));
export const entryById = (id: string): Entry | undefined => byId.get(id);
export const settingById = (id: string): SettingEntry | undefined => {
  const e = byId.get(id);
  return e?.kind === "setting" ? e : undefined;
};

export function defaultOf(id: string): Json {
  const e = settingById(id);
  if (!e) throw new Error(`unknown_setting:${id}`);
  return e.default;
}

// "On" means the value is not false and not "off", so the leaderboard select counts as a feature.
export const isFeatureOn = (value: Json | undefined): boolean => value !== false && value !== "off";

// Whether an entry shows for the given feature switches. Used by the rail, the palette and the Settings page.
export const entryVisible = (e: Entry, on: (f: FeatureId) => boolean): boolean => !e.feature || on(e.feature);
