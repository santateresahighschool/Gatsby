"use client";

import { useState } from "react";
import type { JoinKind, JoinLink, PendingMember } from "@/db/types";
import { toast, write } from "@/lib/write";
import { Button } from "@/ui/button";
import { QrDialog, copy as copyLink, useCanShare } from "@/features/teacher/setup-checklist";
import { useSchoolName } from "@/features/teacher/school-identity";
import { approve, decline, requeue, rotateLink } from "./actions";

const ROWS: { kind: JoinKind; label: string }[] = [
  { kind: "student", label: "Students" },
  { kind: "staff", label: "Staff" },
];
const row = "flex min-h-11 items-center justify-between gap-3 px-2 text-[15px] min-[900px]:min-h-9 min-[900px]:text-[13px]";

function LinkRow({ kind, label, token, onToken }: { kind: JoinKind; label: string; token: string | undefined; onToken: (t: string) => void }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState(false);
  const school = useSchoolName();
  const canShare = useCanShare();

  async function rotate() {
    setBusy(true);
    const r = await rotateLink(kind);
    setBusy(false);
    setSure(false);
    if (r.ok && r.token) {
      onToken(r.token);
      toast.success("New link ready. The old link and any QR you printed stopped working.");
    } else if (!r.ok) toast.error(r.error);
  }

  return (
    <div>
      <div className={row}>
        <span>{label}</span>
        <div className="flex items-center gap-1">
          {sure ? (
            <>
              <Button variant="ink" size="row" pending={busy} onClick={() => void rotate()}>
                Replace
              </Button>
              <Button size="row" onClick={() => setSure(false)}>Keep it</Button>
            </>
          ) : (
            <>
              <Button size="row" disabled={!token} onClick={() => void copyLink(token, school, kind, canShare)}>
                {canShare ? "Share" : "Copy"}
              </Button>
              <Button size="row" disabled={!token} onClick={() => setQr(true)}>
                QR
              </Button>
              <Button size="row" disabled={!token} onClick={() => setSure(true)}>
                New link
              </Button>
            </>
          )}
        </div>
      </div>
      {sure && <p className="px-2 pb-2 text-[13px] text-ink-2">Replace the link? The old link and any QR you printed stop working.</p>}
      {qr && token && <QrDialog token={token} kind={kind === "staff" ? "Staff" : "Student"} onClose={() => setQr(false)} />}
    </div>
  );
}

function Waiting({ person, onGone, onBack }: { person: PendingMember; onGone: () => void; onBack: () => void }) {
  function answer(verb: "Approved" | "Declined", commit: (id: string) => ReturnType<typeof approve>) {
    void write({
      label: `${verb} ${person.name}`,
      key: `member:${person.id}`,
      fail: `Could not answer ${person.name}`,
      apply: onGone,
      revert: onBack,
      commit: () => commit(person.id),
      undoCommit: () => requeue(person.id),
    });
  }
  return (
    <div className={`${row} py-1`}>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="mr-2">{person.name}</span>
        <span className="whitespace-nowrap text-[13px] text-ink-3 min-[900px]:text-[12px]">{person.role === "staff" ? "Staff" : person.grade != null ? `Grade ${person.grade}` : "Student"}</span>
      </span>
      <div className="flex shrink-0 items-center gap-1">
        <Button size="row" onClick={() => answer("Declined", decline)}>Decline</Button>
        <Button variant="primary" size="row" onClick={() => answer("Approved", approve)}>
          Approve
        </Button>
      </div>
    </div>
  );
}

export function InviteSection({ links, pending }: { links: JoinLink[]; pending: PendingMember[] }) {
  const [tokens, setTokens] = useState<Record<string, string>>(() => Object.fromEntries(links.map((l) => [l.kind, l.token])));
  const [gone, setGone] = useState<Set<string>>(new Set());
  const shown = pending.filter((p) => !gone.has(p.id));
  const mark = (id: string, on: boolean) =>
    setGone((g) => {
      const n = new Set(g);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  return (
    <section id="invite" className="mb-8 scroll-mt-8">
      <h2 className="mb-1 px-2 text-[13px] text-ink-3 min-[900px]:text-[12px]">Invite</h2>
      <div className="divide-y divide-line">
        {ROWS.map((r) => (
          <LinkRow key={r.kind} {...r} token={tokens[r.kind]} onToken={(t) => setTokens((s) => ({ ...s, [r.kind]: t }))} />
        ))}
      </div>
      <h2 className="mt-5 mb-1 px-2 text-[13px] text-ink-3 min-[900px]:text-[12px]">Waiting for approval</h2>
      {shown.length ? (
        <div className="divide-y divide-line">
          {shown.map((p) => (
            <Waiting key={p.id} person={p} onGone={() => mark(p.id, true)} onBack={() => mark(p.id, false)} />
          ))}
        </div>
      ) : (
        <p className={`${row} text-ink-3`}>No one is waiting.</p>
      )}
    </section>
  );
}
