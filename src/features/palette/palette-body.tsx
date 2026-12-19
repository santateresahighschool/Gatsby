"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Kbd } from "@/ui/kbd";
import { hours } from "@/lib/time";
import { useTeacher } from "@/features/teacher/store";
import { useFlag, useFeatureOn } from "@/features/settings/use-flags";
import { REGISTRY } from "@/features/settings/registry";
import { DOCS } from "@/features/docs/docs";
import { pageWords, settingHits } from "./palette-items";

const PAGES = [
  { label: "Today", href: "/teacher", keys: ["G", "T"] },
  { label: "Review", href: "/teacher/review", keys: ["G", "R"] },
  { label: "Signups", href: "/teacher/signups", keys: ["G", "S"] },
  { label: "Calendar", href: "/teacher/calendar", keys: ["G", "C"] },
  { label: "People", href: "/teacher/students", keys: ["G", "U"] },
  { label: "Paper", href: "/teacher/paper", keys: ["G", "P"] },
  { label: "Settings", href: "/teacher/settings", keys: ["G", ","] },
  { label: "Switch school", href: "/schools", keys: [] },
];

export default function Body() {
  const t = useTeacher();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const kiosk = useFlag("kiosk");
  const behindPace = useFlag("behind_pace");
  const featureOn = useFeatureOn();
  const settings = settingHits(REGISTRY, featureOn);
  const openDoc = (slug?: string) => window.open(slug ? `/docs/${slug}` : "/docs", "_blank", "noopener");

  const run = (fn: () => void) => () => {
    t.setPaletteOpen(false);
    fn();
  };

  return (
    <Command loop className="flex flex-col">
      <Command.Input
        autoFocus
        value={query}
        onValueChange={setQuery}
        placeholder="Search or jump to"
        className="h-12 w-full border-b border-line bg-transparent px-4 text-[15px] outline-none max-[899px]:text-[16px] placeholder:text-ink-3"
      />
      <Command.List className="scroll-y max-h-[340px] p-1.5 max-[899px]:max-h-[min(340px,calc(86dvh-96px))] [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:text-ink-3 [&_[cmdk-group]+[cmdk-group]]:mt-1">
        <Command.Empty className="px-2 py-6 text-[13px] text-ink-3">No results.</Command.Empty>

        <Command.Group heading="Go to">
          {PAGES.map((p) => (
            <Item key={p.href} value={`go ${p.label} ${pageWords(REGISTRY, p.href)}`} onSelect={run(() => router.push(p.href))} keys={p.keys}>
              {p.label}
            </Item>
          ))}
        </Command.Group>

        <Command.Group heading="Filters">
          <Item value="view missing check-out" onSelect={run(() => router.push("/teacher/signups?view=missing"))}>
            Missing check-out
          </Item>
          <Item value="view not joined students" onSelect={run(() => router.push("/teacher/students?view=not-joined"))}>
            Not joined
          </Item>
          {behindPace && (
            <Item value="view behind pace" onSelect={run(() => router.push("/teacher/students?view=behind-pace"))}>
              Behind pace
            </Item>
          )}
        </Command.Group>

        <Command.Group heading="Invite">
          <Item value="invite students staff pending members" onSelect={run(() => router.push("/teacher/settings#invite"))}>
            Invite
          </Item>
        </Command.Group>

        <Command.Group heading="Create">
          <Item value="new shift create" onSelect={run(() => t.openCreate())} keys={["C"]}>
            New shift
          </Item>
          <Item value="assign people ask shift students staff" onSelect={run(() => router.push("/teacher/signups?assign=1"))}>
            Assign people to a shift
          </Item>
          <Item value="check-in word picture show door no qr" onSelect={run(() => router.push("/teacher/signups?word=1"))}>
            Check-in word
          </Item>
          <Item value="import roster students csv paste" onSelect={run(() => router.push("/teacher/students/import"))}>
            Import roster
          </Item>
          <Item value="pull students roster from canvas sync classes" onSelect={run(() => router.push("/teacher/students/import"))}>
            Pull students from Canvas
          </Item>
          {kiosk && (
            <Item value="open kiosk" onSelect={run(() => router.push("/kiosk"))}>
              Open kiosk
            </Item>
          )}
        </Command.Group>

        {t.hasRowActions && (
          <Command.Group heading="Selection">
            <Item value="mark present attended" onSelect={run(() => t.runRowAction("present"))} keys={["A"]}>
              Mark present
            </Item>
            <Item value="mark absent" onSelect={run(() => t.runRowAction("absent"))} keys={["N"]}>
              Mark absent
            </Item>
          </Command.Group>
        )}

        <Command.Group heading="Settings">
          {settings.map((h) => (
            <Item key={h.id} value={h.value} onSelect={run(() => router.push(h.href))} meta={h.section}>
              {h.label}
            </Item>
          ))}
        </Command.Group>

        <Command.Group heading="Help">
          <Item value="help docs guides open the docs how do i" onSelect={run(() => openDoc())}>
            Open the docs
          </Item>
          {DOCS.map((d) => (
            <Item key={d.slug} value={`help docs guide ${d.title} ${d.description}`} onSelect={run(() => openDoc(d.slug))}>
              {d.title}
            </Item>
          ))}
        </Command.Group>

        {query.trim() !== "" && (
          <Command.Group heading="Students">
            {t.students.map((s) => (
              <Item key={s.id} value={`student ${s.name}`} onSelect={run(() => router.push(`/teacher/students/${s.id}`))} meta={`${s.grade ? `Grade ${s.grade}  ·  ` : ""}${hours(s.hours)} h`}>
                {s.name}
              </Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
    </Command>
  );
}

function Item({
  children,
  value,
  onSelect,
  keys,
  meta,
}: {
  children: React.ReactNode;
  value: string;
  onSelect: () => void;
  keys?: string[];
  meta?: string;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex h-8 cursor-default items-center justify-between rounded-control px-2 text-[13px] data-[selected=true]:bg-panel max-[899px]:h-11 max-[899px]:text-[15px]"
    >
      {children}
      <span className="num flex items-center gap-1 text-ink-3">
        {meta}
        {keys?.map((k) => <Kbd key={k} className="max-[899px]:hidden">{k}</Kbd>)}
      </span>
    </Command.Item>
  );
}
