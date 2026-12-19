import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { CLIPS, clipFor, videoType } from "./clips.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { TOUR_STEPS } from "./tour-steps.ts";

test("clips: a key with no video renders nothing", () => {
  assert.equal(clipFor("add-students", { "add-students": { title: "T" } }), null);
  assert.equal(clipFor("nope", {}), null);
  assert.equal(clipFor(undefined), null);
  assert.equal(clipFor(null), null);
});

test("clips: mp4 and webm play, anything else is ignored", () => {
  const table = {
    a: { title: "A", src: "/videos/a.mp4" },
    b: { title: "B", src: "https://x.supabase.co/storage/v1/object/public/clips/b.webm?t=1" },
    c: { title: "C", src: "/videos/c.mov" },
  };
  assert.deepEqual(clipFor("a", table), { key: "a", title: "A", src: "/videos/a.mp4", type: "video/mp4" });
  assert.equal(clipFor("b", table)?.type, "video/webm");
  assert.equal(clipFor("c", table), null);
  assert.equal(videoType("/x.MP4"), "video/mp4");
});

test("clips: the registry keeps its nine keys, none playing until recorded", () => {
  assert.deepEqual(Object.keys(CLIPS).sort(), ["add-students", "calendar", "canvas", "first-shift", "hours", "kiosk", "review-deck", "share-join-link", "student-join"]);
  for (const k of Object.keys(CLIPS)) assert.equal(clipFor(k), null, `${k} has no video yet`);
});

test("clips: a recorded key plays from public/videos/clips/<key>.mp4, with captions when asked", () => {
  const table = { "add-students": { title: "Add", captions: true }, kiosk: { title: "Kiosk" } };
  assert.deepEqual(clipFor("add-students", table, ["add-students"]), {
    key: "add-students",
    title: "Add",
    src: "/videos/clips/add-students.mp4",
    type: "video/mp4",
    captions: "/videos/clips/add-students.vtt",
  });
  assert.equal(clipFor("kiosk", table, ["add-students"]), null);
  assert.equal(clipFor("kiosk", table, ["kiosk"])?.captions, undefined);
});

test("clips: every tour step's clip is a registry key", () => {
  for (const s of TOUR_STEPS) if (s.clip) assert.ok(s.clip in CLIPS, `${s.id} points at ${s.clip}`);
});
