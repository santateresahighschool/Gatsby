"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ListFilter, X } from "lucide-react";
import type { ShiftWithCounts, SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { dayShort, isPast } from "@/lib/time";
import { Popover, MenuItem } from "@/features/teacher/popover";
import { Chip, DisplayOptions, Empty, Segmented, ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { layerOpen, useHotkeys, useLayer } from "@/features/teacher/use-hotkeys";
import { useListNav } from "@/features/teacher/use-list-nav";
import { useQueryState } from "@/features/teacher/use-query-state";
import { CancelledRows } from "./cancelled";
import { AssignDialog } from "@/features/assignments/assign-dialog";
import { WordDialog } from "@/features/kiosk/word-dialog";
import { BatchDialog, type BatchKind } from "./batch-dialog";
import { SignupBoard } from "./board";
import { Peek } from "./peek";
import { COLUMNS, columnOf, type Column } from "./status";
import { SignupTable, type Cols, type Group } from "./table";
import { emptyLine } from "./empty-copy";

const TABS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "attention", label: "Needs attention" },
  { id: "all", label: "All" },
];

function inView(view: string, r: SignupRow, tz: string) {
  if (view === "upcoming") return !isPast(r.shift.date, r.shift.end, tz);
  if (view === "attention") return r.attendance === "review" || r.attendance === "missing_checkout" || r.slot === "waitlist";
  if (view === "missing") return r.attendance === "missing_checkout";
  return true;
}

export function SignupsView() {
  const t = useTeacher();
  const sc = useSchoolClock();
  const router = useRouter();
  const [view, setView] = useQueryState("view", "upcoming");
  const [layout, setLayout] = useQueryState("layout", "table");
  const [shiftParam, setShift] = useQueryState("shift", "");
  const [assignParam, setAssign] = useQueryState("assign", "");
  const [wordParam, setWord] = useQueryState("word", "");
  const [cols, setCols] = useState<Cols>({ grade: true, io: true, hours: true });
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [peek, setPeek] = useState(false);
  const [batch, setBatch] = useState<BatchKind | null>(null);
  const anchor = useRef<string | null>(null);
  const board = layout === "board";

  const viewRows = useMemo(() => t.signups.filter((r) => inView(view, r, sc.tz)), [t.signups, view, sc.tz]);
  const fallbackShift = board ? (t.shifts.find((s) => sc.isLive(s.date, s.start, s.end))?.id ?? viewRows[0]?.shiftId ?? "") : "";
  const shiftId = shiftParam || fallbackShift;
  const rows = useMemo(() => viewRows.filter((r) => !shiftId || r.shiftId === shiftId), [viewRows, shiftId]);

  const groups = useMemo<Group[]>(
    () =>
      t.shifts
        .map((shift) => ({ shift, rows: rows.filter((r) => r.shiftId === shift.id) }))
        .filter((g) => g.rows.length > 0),
    [t.shifts, rows],
  );

  const columns = useMemo(() => {
    const m: Record<Column, SignupRow[]> = { signed: [], here: [], present: [], absent: [], waitlist: [] };
    rows.forEach((r) => m[columnOf(r)].push(r));
    return m;
  }, [rows]);

  const order = useMemo(
    () => (board ? COLUMNS.flatMap((c) => columns[c.id]) : groups.filter((g) => !shut[g.shift.id]).flatMap((g) => g.rows)).map((r) => r.id),
    [board, columns, groups, shut],
  );
  const nav = useListNav(order);
  const row = rows.find((r) => r.id === nav.current) ?? null;
  const shiftFilter = t.shifts.find((s) => s.id === shiftId);
  // The word is for the shift being looked at, else the one running now, else the next one.
  const wordShift = shiftFilter ?? t.shifts.find((s) => sc.isLive(s.date, s.start, s.end)) ?? t.shifts.find((s) => !sc.isPast(s.date, s.end));

  const visibleSelected = [...selected].filter((id) => order.includes(id));
  const targets = visibleSelected.length ? visibleSelected : nav.current ? [nav.current] : [];

  const clear = () => setSelected(new Set());
  useLayer(peek, () => setPeek(false));
  useLayer(selected.size > 0, clear);

  function check(id: string, range: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (range && anchor.current && order.includes(anchor.current)) {
        const [a, b] = [order.indexOf(anchor.current), order.indexOf(id)].sort((x, y) => x - y);
        order.slice(a, b + 1).forEach((x) => next.add(x));
      } else if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    anchor.current = id;
  }

  function mark(to: "present" | "absent") {
    if (!targets.length) return;
    t.mark(targets, to);
    clear();
  }

  function removeTargets() {
    if (!targets.length) return;
    t.remove(targets);
    clear();
    setPeek(false);
  }

  const { setRowActions } = t;
  const latest = useRef(mark);
  useEffect(() => {
    latest.current = mark;
  });
  useEffect(() => {
    setRowActions({ present: () => latest.current("present"), absent: () => latest.current("absent") });
    return () => setRowActions(null);
  }, [setRowActions]);

  useHotkeys({
    j: () => nav.move(1),
    k: () => nav.move(-1),
    x: () => nav.current && check(nav.current, false),
    "mod+a": (e) => {
      const t = e.target;
      const typing = t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
      if (typing || layerOpen() || !order.length) return;
      e.preventDefault();
      setSelected(new Set(order));
    },
    w: () => wordShift && setWord("1"),
    space: (e) => {
      e.preventDefault();
      if (nav.current) setPeek((v) => !v);
    },
    enter: () => row && router.push(`/teacher/students/${row.studentId}`),
    a: () => mark("present"),
    n: () => mark("absent"),
    i: () => setAssign("1"),
  });

  const pick = (id: string) => {
    nav.setCurrent(id);
    setPeek(true);
  };
  const onAdd = (s: ShiftWithCounts) => t.openCreate({ title: s.title, location: s.location, start: s.start, end: s.end, capacity: s.capacity, creditRule: s.creditRule });

  const attention = useMemo(() => t.signups.filter((r) => inView("attention", r, sc.tz)).length, [t.signups, sc.tz]);
  const tabs = view === "missing" ? [...TABS, { id: "missing", label: "Missing check-out" }] : TABS;

  const shiftFilterMenu = (phone?: boolean) => (
    <Popover
      align={phone ? "end" : "start"}
      trigger={(open, toggle) =>
        phone ? (
          <button aria-label="Filter by shift" aria-expanded={open} onClick={toggle} className={cn("grid size-11 shrink-0 place-items-center rounded-full text-ink-3 active:bg-panel", (open || !!shiftParam) && "bg-panel text-ink")}>
            <ListFilter size={20} strokeWidth={1.5} />
          </button>
        ) : (
          <Chip active={open || !!shiftParam} onClick={toggle} onClear={shiftParam ? () => setShift(null) : undefined}>
            {shiftFilter ? `${shiftFilter.title}, ${dayShort(shiftFilter.date)}` : "All shifts"}
          </Chip>
        )
      }
      className="w-72"
    >
          {(close) => (
            <div className="scroll-y max-h-72">
              <MenuItem active={!shiftParam} onClick={() => (setShift(null), close())}>
                All shifts
              </MenuItem>
              {t.shifts
                .filter((s) => t.signups.some((r) => r.shiftId === s.id))
                .map((s) => (
                  <MenuItem key={s.id} active={s.id === shiftParam} onClick={() => (setShift(s.id), close())} hint={<span className="num text-ink-3">{dayShort(s.date)}</span>}>
                    {s.title}
                  </MenuItem>
                ))}
            </div>
          )}
        </Popover>
  );

  // Below 900px the list is one phone column; on a tablet it stays 640px wide and centered instead of stretching.
  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col max-[899px]:mx-auto max-[899px]:max-w-[640px]">
      <ViewHeader
        crumbs={shiftParam && shiftFilter ? [{ label: "Signups", href: "/teacher/signups" }, shiftFilter.title] : ["Signups"]}
        filters={
          <>
            {shiftFilterMenu()}
            {wordShift && (
              <Button onClick={() => setWord("1")} className="max-[899px]:hidden">
                Check-in word
              </Button>
            )}
          </>
        }
        desktopOnly
        switcherTop={!(shiftParam && shiftFilter)}
        display={<DisplayOptions chips={[{ id: "grade", label: "Grade", on: cols.grade }, { id: "io", label: "In / out", on: cols.io }, { id: "hours", label: "Hours", on: cols.hours }]} onToggle={(id) => setCols((c) => ({ ...c, [id]: !c[id as keyof Cols] }))} />}
        switcher={
          <Segmented
            items={[
              { id: "table", label: "Table" },
              { id: "board", label: "Board" },
            ]}
            value={board ? "board" : "table"}
            onChange={(v) => setLayout(v)}
          />
        }
      />
      <div className="flex h-10 shrink-0 items-center gap-1 px-3 max-[899px]:h-12 max-[899px]:gap-0 max-[899px]:pr-4 max-[899px]:pl-2">
        <div className="flex min-w-0 items-center gap-1 max-[899px]:gap-0 max-[899px]:overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setView(tab.id)}
              aria-current={view === tab.id || undefined}
              className="group/tab shrink-0 rounded-control outline-none focus-visible:ring-2 focus-visible:ring-accent max-[899px]:h-11 max-[899px]:rounded-full max-[899px]:px-0.5"
            >
              <span className={cn("flex h-7 items-center rounded-control px-2.5 text-[13px] text-ink-2 group-hover/tab:bg-panel max-[899px]:h-9 max-[899px]:rounded-full max-[899px]:px-2 max-[899px]:text-[15px]", view === tab.id && "bg-panel font-medium text-ink")}>
                {tab.id === "attention" ? (
                  <>
                    <span className="max-[359px]:hidden">{tab.label}</span>
                    <span className="min-[360px]:hidden">Attention</span>
                  </>
                ) : (
                  tab.label
                )}
                {tab.id === "attention" && attention > 0 && <span className="num ml-1.5 text-ink-3">{attention}</span>}
              </span>
            </button>
          ))}
        </div>
        {t.shifts.length > 0 && (
          <Button onClick={() => setAssign("1")} className="ml-auto max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px] min-[900px]:ml-auto">
            Assign
          </Button>
        )}
        <span className="min-[900px]:hidden">{shiftFilterMenu(true)}</span>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <div className="scroll-y h-full overflow-x-auto">
            <div className={cn("h-full", board ? "min-[900px]:min-w-[960px]" : "pb-20 min-[900px]:min-w-[680px]")}>
              {rows.length === 0 ? (
                <Empty
                  action={shiftFilter ? "Assign people" : view === "all" || t.shifts.length === 0 ? "New shift" : undefined}
                  k={shiftFilter ? "I" : "C"}
                  onAction={() => (shiftFilter ? setAssign("1") : t.openCreate())}
                >
                  {emptyLine(view, !!shiftFilter)}
                </Empty>
              ) : board ? (
                <SignupBoard columns={columns} showShift={!shiftId} current={nav.current} selected={selected} onPick={pick} onCheck={check} />
              ) : (
                <SignupTable
                  groups={groups}
                  cols={cols}
                  shut={shut}
                  onToggle={(id) => setShut((p) => ({ ...p, [id]: !p[id] }))}
                  onAdd={onAdd}
                  onRest={(ids) => t.mark(ids, "absent")}
                  current={nav.current}
                  selected={selected}
                  onPick={pick}
                  onCheck={check}
                />
              )}
              {shiftFilter && <CancelledRows shiftId={shiftFilter.id} on={new Set(t.signups.filter((r) => r.shiftId === shiftFilter.id).map((r) => r.studentId))} version={t.signups.filter((r) => r.shiftId === shiftFilter.id).length} />}
            </div>
          </div>

          {visibleSelected.length > 0 && !batch && (
            <div className="rise absolute bottom-4 left-1/2 z-30 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-0.5 rounded-menu border border-line bg-bg p-1 shadow-[0_8px_24px_oklch(0_0_0/0.12)]">
              <button aria-label="Clear selection" onClick={clear} className="grid size-7 place-items-center rounded-control text-ink-3 hover:bg-panel hover:text-ink">
                <X size={14} strokeWidth={1.5} />
              </button>
              <span className="num pr-3 pl-1 text-[13px] whitespace-nowrap text-ink-2">{visibleSelected.length} selected</span>
              <Button onClick={() => mark("present")}>Present</Button>
              <Button onClick={() => mark("absent")}>Absent</Button>
              <Button onClick={() => setBatch("hours")}>Add hours</Button>
              <Popover
                above
                align="end"
                className="min-w-40"
                trigger={(open, toggle) => (
                  <Button aria-expanded={open} onClick={toggle} className={cn(open && "bg-panel text-ink")}>
                    More
                  </Button>
                )}
              >
                {(close) => (
                  <>
                    <MenuItem onClick={() => (setBatch("shift"), close())}>Add to shift</MenuItem>
                    <MenuItem onClick={() => (removeTargets(), close())}>
                      <span className="text-bad">Remove</span>
                    </MenuItem>
                  </>
                )}
              </Popover>
            </div>
          )}
        </div>

        <WordDialog shift={wordShift} open={!!wordParam && !!wordShift} onClose={() => setWord(null)} />
        <Peek row={row} open={peek && !!row} onClose={() => setPeek(false)} onShift={(id) => (setShift(id), setPeek(false))} />
      </div>
      <AssignDialog open={!!assignParam} shiftId={shiftId} onPick={setShift} onClose={() => setAssign(null)} />
      <BatchDialog
        kind={batch}
        rows={t.signups.filter((r) => selected.has(r.id) && order.includes(r.id))}
        onClose={() => setBatch(null)}
        onDone={() => {
          setBatch(null);
          clear();
        }}
      />
    </div>
  );
}
