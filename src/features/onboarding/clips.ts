// The one registry of corner how-to clips, keyed by the task they teach. The tour and the setup checklist claim a key for the
// step on screen, and the corner player shows it only once the clip is recorded, so a key can ship long before its video.
//
// To add a clip (example: add-students):
//   1. Drop the file at public/videos/clips/add-students.mp4 (H.264 mp4, a few MB at most; .webm also works, see step 2).
//   2. Add the key to RECORDED below: `export const RECORDED: readonly ClipKey[] = ["add-students"];`
//      For a .webm or a Supabase storage URL instead, put the full URL in that key's `src` in CLIPS and skip RECORDED.
//   3. Optional captions: drop public/videos/clips/add-students.vtt and set `captions: true` on that key's line in CLIPS.
export type ClipKey =
  | "add-students"
  | "first-shift"
  | "share-join-link"
  | "review-deck"
  | "kiosk"
  | "canvas"
  | "calendar"
  | "hours"
  | "student-join";

export type Clip = { title: string; src?: string; captions?: boolean };

export const CLIPS: Record<ClipKey, Clip> = {
  "add-students": { title: "Add your students" },
  "first-shift": { title: "Make your first shift" },
  "share-join-link": { title: "Share the join link" },
  "review-deck": { title: "Review check-ins" },
  kiosk: { title: "Run the kiosk" },
  canvas: { title: "Connect Canvas" },
  calendar: { title: "Use the calendar" },
  hours: { title: "Edit hours" },
  "student-join": { title: "Join your club" },
};

// Keys whose file sits at public/videos/clips/<key>.mp4. Empty until Josh records them.
export const RECORDED: readonly ClipKey[] = ["add-students", "review-deck"];

export const clipPath = (key: string, ext = "mp4") => `/videos/clips/${key}.${ext}`;

export type ClipView = { key: ClipKey; title: string; src: string; type: "video/mp4" | "video/webm"; captions?: string };

// The player only trusts the two formats every current browser plays.
export function videoType(src: string): ClipView["type"] | null {
  const path = src.split(/[?#]/)[0].toLowerCase();
  if (path.endsWith(".mp4")) return "video/mp4";
  if (path.endsWith(".webm")) return "video/webm";
  return null;
}

export function clipFor(
  key: string | null | undefined,
  table: Record<string, Clip> = CLIPS,
  recorded: readonly string[] = RECORDED,
): ClipView | null {
  const clip = key ? table[key] : undefined;
  if (!key || !clip) return null;
  const src = clip.src?.trim() || (recorded.includes(key) ? clipPath(key) : "");
  const type = src ? videoType(src) : null;
  if (!src || !type) return null;
  return { key: key as ClipKey, title: clip.title, src, type, ...(clip.captions ? { captions: clipPath(key, "vtt") } : {}) };
}
