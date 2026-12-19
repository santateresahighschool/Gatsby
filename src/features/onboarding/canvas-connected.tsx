"use client";

import { useEffect, useState } from "react";
import { write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Switch } from "@/ui/switch";
import { allowCanvasSender, canvasAssignments, chooseCanvasTarget } from "@/features/canvas/actions";
import type { CanvasAssignment } from "@/features/canvas/api";
import type { CanvasAccess } from "@/db/school-canvas";

type Connected = Extract<CanvasAccess, { connected: true }>;
const label = "text-[13px] text-ink-2";
const NOTHING_WRITTEN = "Gatsby will not write anything to Canvas until you confirm a grade preview.";

// The connected screen of the Canvas panel (ADR 0079). The holder picks the assignment grades go to and chooses which
// other admins may send grades; any other admin only sees who connected it and whether they may send.
export function CanvasConnected({ access, students, onAgain, onDisconnect, onClose, onChanged }: { access: Connected; students: string; onAgain: () => void; onDisconnect: () => void; onClose: () => void; onChanged: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <>
      <p className="text-[15px] text-ink-2">
        Connected: <span className="font-medium text-ink">{access.course_name}</span>
        {students}.{" "}
        {access.holder ? NOTHING_WRITTEN : `${access.holder_name ?? "Another admin"} connected it, and only they can change it. ${access.can_send ? "You may send grades." : "You can send grades once they allow you."}`}
      </p>
      {access.holder && (
        <>
          <Target current={access.target} onSaved={onChanged} />
          <Senders admins={access.admins} onChanged={onChanged} />
        </>
      )}
      {sure ? (
        <div className="flex flex-col gap-3" role="group" aria-label="Confirm disconnect">
          <p className="text-[15px] text-ink md:text-[13px]">Disconnect Canvas? It deletes the saved token, so you will need a new one to connect again.</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSure(false)} autoFocus className="max-[899px]:h-11">
              Keep it
            </Button>
            <Button variant="ink" onClick={onDisconnect} className="max-[899px]:h-11">
              Disconnect
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex justify-end gap-2">
          {access.holder && (
            <>
              <Button variant="outline" onClick={() => setSure(true)} className="max-[899px]:h-11">
                Disconnect
              </Button>
              <Button variant="outline" onClick={onAgain} className="max-[899px]:h-11">
                Reconnect
              </Button>
            </>
          )}
          <Button variant="ink" onClick={onClose} className="max-[899px]:h-11">
            Done
          </Button>
        </div>
      )}
    </>
  );
}

const select = "h-11 w-full rounded-control border border-line bg-bg px-3 text-[16px] text-ink outline-none focus:border-accent md:h-9 md:text-[13px]";

function Target({ current, onSaved }: { current: Connected["target"]; onSaved: () => void }) {
  const [list, setList] = useState<CanvasAssignment[] | "error" | null>(null);
  const [value, setValue] = useState(current ? String(current.id) : "");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    canvasAssignments().then((r) => live && (r.ok ? setList(r.assignments) : (setError(r.error), setList("error")))).catch(() => live && setList("error"));
    return () => void (live = false);
  }, []);

  function pick(v: string) {
    const was = value;
    const id = v ? Number(v) : null;
    void write({
      label: id ? "Saved the Canvas assignment" : "Cleared the Canvas assignment",
      key: "school:canvas:target",
      fail: "Could not save the Canvas assignment",
      apply: () => setValue(v),
      revert: () => setValue(was),
      commit: async () => {
        const r = await chooseCanvasTarget(id);
        if (r.ok) onSaved();
        return r;
      },
      undoCommit: () => chooseCanvasTarget(was ? Number(was) : null),
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="canvas-target" className={label}>
        Assignment grades go to
      </label>
      {list === null ? (
        <p className="text-[15px] text-ink-3 md:text-[13px]">Reading your assignments from Canvas.</p>
      ) : list === "error" ? (
        <p role="alert" className="text-[15px] text-bad md:text-[13px]">
          {error ?? "Could not read your assignments from Canvas. Reopen this and try again."}
        </p>
      ) : (
        <select id="canvas-target" value={value} onChange={(e) => pick(e.target.value)} className={select}>
          <option value="">{list.length ? "Pick an assignment" : "This course has no assignments yet"}</option>
          {current && !list.some((a) => a.id === current.id) && <option value={current.id}>{current.name}</option>}
          {list.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
              {a.points !== null ? ` (${a.points} pts)` : ""}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function Senders({ admins, onChanged }: { admins: Connected["admins"]; onChanged: () => void }) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(admins.map((a) => [a.id, a.can_send])));
  if (!admins.length) return null;
  const toggle = (id: string, name: string, v: boolean) =>
    void write({
      label: v ? `${name} can send grades` : `${name} can no longer send grades`,
      key: `school:canvas:sender:${id}`,
      fail: "Could not change who can send grades",
      apply: () => setOn((o) => ({ ...o, [id]: v })),
      revert: () => setOn((o) => ({ ...o, [id]: !v })),
      commit: async () => {
        const r = await allowCanvasSender(id, v);
        if (r.ok) onChanged();
        return r;
      },
      undoCommit: () => allowCanvasSender(id, !v),
    });
  return (
    <div className="flex flex-col gap-1">
      <span className={label}>Admins who may send grades</span>
      <p className="text-[13px] text-ink-3 max-[899px]:text-[15px]">They never see the token. You can take this back any time.</p>
      {admins.map((a) => (
        <label key={a.id} className="flex min-h-11 items-center justify-between gap-3 text-[15px] md:min-h-9 md:text-[13px]">
          <span className="min-w-0 truncate">{a.name}</span>
          <Switch checked={on[a.id] ?? false} onChange={(v) => toggle(a.id, a.name, v)} label={`${a.name} may send grades`} />
        </label>
      ))}
    </div>
  );
}
