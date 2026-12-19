"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { renderSVG } from "uqr";
import { cn } from "@/lib/cn";
import { toast } from "@/lib/write";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { Glyph } from "@/ui/glyph";
import { Kbd } from "@/ui/kbd";
import { ClipVideo, useClipClaim } from "@/features/onboarding/clip-corner";
import { clipFor } from "@/features/onboarding/clips";
import { CanvasPanel } from "@/features/onboarding/canvas-panel";
import { inviteMessage, shareLabel } from "@/features/join/invite-link";
import { useSchoolName } from "./school-identity";
import { PosterActions } from "@/features/join/qr-poster";
import { useTeacher } from "./store";
import { reviewLine, setupDone, setupProgress, stillArriving, type Setup } from "./setup-steps";

export type { Setup };

const link = (token: string) => `${window.location.origin}/join/${token}`;

const none = () => () => {};
// Phones (and some desktops) can hand the link to Messages, GroupMe or Classroom; the server render never claims it.
export const useCanShare = () => useSyncExternalStore(none, () => typeof navigator !== "undefined" && typeof navigator.share === "function", () => false);

// Hands the link and its sentence to the share sheet when there is one, otherwise copies both. Closing the sheet is not an error.
export async function copy(token: string | undefined, school = "", kind: "student" | "staff" = "student", share = false) {
  if (!token) return;
  const text = inviteMessage(school, kind);
  if (share && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: school || "Gatsby", text, url: link(token) });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error("Could not open sharing. Try again.");
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${link(token)}`);
    toast.success("Link copied. Paste it in your class chat or show the QR on a screen.");
  } catch {
    toast.error("Could not copy. Try again.");
  }
}

const btn = "max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px]";

type Mode = "now" | "later" | "optional";

// One step at a time: the step to do now carries its buttons, the required steps behind it show only their name, and the
// optional ones below always keep their buttons because nothing waits on them.
function Step({ done, label, mode, children }: { done: boolean; label: string; mode: Mode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-8 items-center gap-3 py-1 pr-3 pl-8 max-[899px]:min-h-14 max-[899px]:flex-wrap max-[899px]:pl-5 max-[899px]:text-[16px]">
      <Glyph state={done ? "done" : "open"} />
      <span className={cn("min-w-0 flex-1 truncate font-medium max-[899px]:whitespace-normal", mode === "later" && !done && "text-ink-3")}>
        {label}
        <span className="sr-only">{done ? ", done" : ", to do"}</span>
      </span>
      {mode !== "later" && <span className="flex shrink-0 items-center gap-1">{children}</span>}
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <div className="mt-1 px-3 py-1 text-[12px] text-ink-3 max-[899px]:text-[15px]">{children}</div>;
}

export function QrDialog({ token, kind = "Student", onClose }: { token: string; kind?: "Student" | "Staff"; onClose: () => void }) {
  const school = useSchoolName();
  const canShare = useCanShare();
  const svg = useMemo(() => renderSVG(link(token), { border: 0, ecc: "M" }), [token]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`${kind} link`} sheet>
      <div className="flex flex-col items-center gap-5 p-8">
        <div role="img" aria-label={`${kind} link QR`} className="size-56 text-ink [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        {kind === "Student" && <PosterActions token={token} />}
        <p className="text-center text-[13px] text-ink-2">{kind === "Student" ? "Students" : "Staff"} scan this with their phone camera.</p>
        <Button variant="ink" onClick={() => void copy(token, school, kind === "Staff" ? "staff" : "student", canShare)} className={btn}>
          {canShare ? "Share link" : "Copy link"}
        </Button>
      </div>
    </Dialog>
  );
}

// The next pending person needs a prompt on Today whatever the checklist says, since the checklist hides once its steps are done.
export function WaitingRow({ count }: { count: number }) {
  const router = useRouter();
  if (count < 1) return null;
  return (
    <div className="flex min-h-9 items-center gap-3 border-b border-line px-4 max-[899px]:min-h-14 max-[899px]:text-[16px]">
      <Glyph state="review" />
      <span className="min-w-0 flex-1 truncate">
        {count === 1 ? "1 staff member asked to join your school." : `${count} staff members asked to join your school.`}
      </span>
      <Button variant="outline" onClick={() => router.push("/teacher/settings#invite")} className={btn}>
        Open requests
      </Button>
    </div>
  );
}

// Pending hours show on Today for every adviser, since on a phone the Review badge sits in the tab bar and is easy to miss.
export function ReviewRow({ count }: { count: number }) {
  const router = useRouter();
  if (count < 1) return null;
  return (
    <div className="flex min-h-9 items-center gap-3 border-b border-line px-4 max-[899px]:min-h-14 max-[899px]:text-[16px]">
      <Glyph state="review" />
      <span className="min-w-0 flex-1 truncate">{reviewLine(count)}</span>
      <Button variant="outline" onClick={() => router.push("/teacher/review")} className={btn}>
        Review
      </Button>
    </div>
  );
}

export function SetupChecklist({ setup }: { setup: Setup }) {
  const { students, shifts, openCreate } = useTeacher();
  const router = useRouter();
  const school = useSchoolName();
  const canShare = useCanShare();
  const verb = canShare ? "Share link" : "Copy link";
  const [qr, setQr] = useState(false);
  const [panel, setPanel] = useState(false);
  // The panel reports a connect or disconnect at once; the page's own count takes over on the next visit.
  const [course, setCourse] = useState<string | null | undefined>(undefined);
  const connected = course === undefined ? setup.canvas : course !== null;
  const done = setupDone({ ...setup, canvas: connected }, students.length, shifts.length);
  const progress = setupProgress(done);
  const now = progress.now;
  const clipOf = { students: "add-students", shift: "first-shift", share: "share-join-link" } as const;
  // The corner clip teaches the step to do now; the Canvas panel plays its own clip inline.
  useClipClaim("checklist", 1, panel || !now ? null : clipOf[now]);
  // Once the first student is in, the share step keeps its buttons until the whole roster has joined, for the second wave.
  const arriving = stillArriving(setup, students.length);
  // Connecting the last open step keeps the panel up so its success screen shows before the list goes away.
  if (progress.finished && !arriving && !panel) return null;

  const nowClip = now ? clipFor(clipOf[now]) : null;
  const mode = (k: keyof typeof clipOf): Mode => (k === now ? "now" : k === "share" && arriving ? "optional" : "later");

  return (
    <section aria-label="Set up">
      <div className="flex h-8 items-center justify-between bg-panel pr-3 pl-3 text-[13px] max-[899px]:h-12 max-[899px]:text-[16px]">
        <span className="font-medium">Set up</span>
        <span className="num text-ink-3">{progress.done}/{progress.total}</span>
      </div>
      <Step done={done.students} label="Add students" mode={mode("students")}>
        <Button variant="primary" onClick={() => router.push("/teacher/students/import")} className={btn}>
          Import roster
        </Button>
        <Button variant="outline" disabled={!setup.studentToken} onClick={() => void copy(setup.studentToken)} className={btn}>
          Copy join link
        </Button>
      </Step>
      <Step done={done.shift} label="Make your first shift" mode={mode("shift")}>
        <Button variant="primary" onClick={() => openCreate()} className={btn}>
          New shift
          <Kbd className="max-[899px]:hidden">C</Kbd>
        </Button>
      </Step>
      <Step done={done.share} label={shareLabel(setup.studentsIn, students.length)} mode={mode("share")}>
        <Button variant="primary" disabled={!setup.studentToken} onClick={() => void copy(setup.studentToken, school, "student", canShare)} className={btn}>
          {verb}
        </Button>
        <Button variant="outline" disabled={!setup.studentToken} onClick={() => setQr(true)} className={btn}>
          QR code
        </Button>
      </Step>
      {/* On a phone the corner player is hidden, so the clip for the step to do now plays here. */}
      {nowClip && !panel && <ClipVideo key={nowClip.key} clip={nowClip} className="mx-3 my-2 max-w-[320px] min-[900px]:hidden" />}
      <div className="max-[899px]:hidden">
        <Heading>Optional</Heading>
        <Step done={done.canvas} label="Connect Canvas" mode="optional">
          {!done.canvas && (
            <Button variant="outline" onClick={() => setPanel(true)} className={btn}>
              Connect
            </Button>
          )}
        </Step>
        <Step done={done.staff} label="Invite staff" mode="optional">
          {!done.staff && (
            <Button variant="outline" disabled={!setup.staffToken} onClick={() => void copy(setup.staffToken, school, "staff", canShare)} className={btn}>
              {verb}
            </Button>
          )}
        </Step>
      </div>
      {panel && <CanvasPanel courseName={course ?? null} onClose={() => setPanel(false)} onChange={setCourse} />}
      {qr && setup.studentToken && <QrDialog token={setup.studentToken} onClose={() => setQr(false)} />}
    </section>
  );
}
