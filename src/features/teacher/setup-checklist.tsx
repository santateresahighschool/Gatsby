"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { renderSVG } from "uqr";
import { toast } from "@/lib/write";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { Glyph } from "@/ui/glyph";
import { Kbd } from "@/ui/kbd";
import { CanvasPanel } from "@/features/onboarding/canvas-panel";
import { useTeacher } from "./store";

// What the checklist reads from the database that the console store does not hold.
export type Setup = { staff: number; waiting: number; studentsIn: number; canvas: boolean; studentToken?: string; staffToken?: string };

// Every step's done state is a count of real rows: students and shifts from the console store, staff from the page's read.
export function setupDone(setup: Setup, students: number, shifts: number) {
  return { students: students > 0, share: setup.studentsIn > 0, canvas: setup.canvas, staff: setup.staff > 1, shift: shifts > 0 };
}

const link = (token: string) => `${window.location.origin}/join/${token}`;

export async function copy(token: string | undefined) {
  if (!token) return;
  try {
    await navigator.clipboard.writeText(link(token));
    toast.success("Link copied. Paste it in your class chat or show the QR on a screen.");
  } catch {
    toast.error("Could not copy. Try again.");
  }
}

const btn = "max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px]";

function Step({ done, label, children }: { done: boolean; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-8 items-center gap-3 py-1 pr-3 pl-8 max-[899px]:min-h-14 max-[899px]:flex-wrap max-[899px]:pl-5 max-[899px]:text-[16px]">
      <Glyph state={done ? "done" : "open"} />
      <span className="min-w-0 flex-1 truncate font-medium max-[899px]:whitespace-normal">
        {label}
        <span className="sr-only">{done ? ", done" : ", to do"}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1">{children}</span>
    </div>
  );
}

export function QrDialog({ token, kind = "Student", onClose }: { token: string; kind?: "Student" | "Staff"; onClose: () => void }) {
  const svg = useMemo(() => renderSVG(link(token), { border: 0, ecc: "M" }), [token]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`${kind} link`} sheet>
      <div className="flex flex-col items-center gap-5 p-8">
        <div role="img" aria-label={`${kind} link QR`} className="size-56 text-ink [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="text-center text-[13px] text-ink-2">{kind === "Student" ? "Students" : "Staff"} scan this with their phone camera.</p>
        <Button variant="ink" onClick={() => void copy(token)} className={btn}>
          Copy link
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
        Review
      </Button>
    </div>
  );
}

export function SetupChecklist({ setup }: { setup: Setup }) {
  const { students, shifts, openCreate } = useTeacher();
  const router = useRouter();
  const [qr, setQr] = useState(false);
  const [panel, setPanel] = useState(false);
  // The panel reports a connect or disconnect at once; the page's own count takes over on the next visit.
  const [course, setCourse] = useState<string | null | undefined>(undefined);
  const connected = course === undefined ? setup.canvas : course !== null;
  const done = setupDone({ ...setup, canvas: connected }, students.length, shifts.length);
  const left = Object.values(done).filter((d) => !d).length;
  // Connecting the last open step keeps the panel up so its success screen shows before the list goes away.
  if (!left && !panel) return null;

  return (
    <section aria-label="Set up">
      <div className="flex h-8 items-center justify-between bg-panel pr-3 pl-3 text-[13px] max-[899px]:h-12 max-[899px]:text-[16px]">
        <span className="font-medium">Set up</span>
        <span className="num text-ink-3">{5 - left}/5</span>
      </div>
      <Step done={done.students} label="Add students (optional)">
        {!done.students && (
          <Button variant="outline" onClick={() => router.push("/teacher/students/import")} className={btn}>
            Import roster
          </Button>
        )}
      </Step>
      <Step done={done.shift} label="First shift">
        {!done.shift && (
          <Button variant="outline" onClick={() => openCreate()} className={btn}>
            New shift
            <Kbd className="max-[899px]:hidden">C</Kbd>
          </Button>
        )}
      </Step>
      <Step done={done.share} label="Share with students">
        {!done.share && (
          <>
            <Button variant="outline" disabled={!setup.studentToken} onClick={() => void copy(setup.studentToken)} className={btn}>
              Copy link
            </Button>
            <Button variant="outline" disabled={!setup.studentToken} onClick={() => setQr(true)} className={btn}>
              QR code
            </Button>
          </>
        )}
      </Step>
      <Step done={done.canvas} label="Connect Canvas (optional)">
        {!done.canvas && (
          <Button variant="outline" onClick={() => setPanel(true)} className={btn}>
            Connect
          </Button>
        )}
      </Step>
      <Step done={done.staff} label="Invite staff (optional)">
        {!done.staff && (
          <Button variant="outline" disabled={!setup.staffToken} onClick={() => void copy(setup.staffToken)} className={btn}>
            Copy link
          </Button>
        )}
      </Step>
      {panel && <CanvasPanel courseName={course ?? null} onClose={() => setPanel(false)} onChange={setCourse} />}
      {qr && setup.studentToken && <QrDialog token={setup.studentToken} onClose={() => setQr(false)} />}
    </section>
  );
}
