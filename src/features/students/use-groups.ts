"use client";

import { useMemo, useState } from "react";
import type { GroupWithMembers, StudentWithHours } from "@/db/types";
import { useQueryState } from "@/features/teacher/use-query-state";
import { write } from "@/lib/write";
import { restoreClaims, setMembers } from "./group-actions";

// The Students page's group filter and membership edits, kept optimistic over the server's copy.
export function useGroups(fromServer: GroupWithMembers[], students: StudentWithHours[]) {
  const [group, setGroup] = useQueryState("group", "");
  const [groups, setGroups] = useState(fromServer);
  const [seen, setSeen] = useState(fromServer);
  if (seen !== fromServer) {
    setSeen(fromServer);
    setGroups(fromServer);
  }
  const groupOn = groups.find((g) => g.id === group);
  const inGroup = useMemo(() => new Set(groupOn?.members.filter((m) => m.confirmed).map((m) => m.personId)), [groupOn]);

  // Adding someone new is undone by taking them out again; confirming or removing a student's own claim is undone by
  // putting the claim back to waiting, so every change here can be undone exactly.
  const setIn = (g: GroupWithMembers, ids: string[], on: boolean) => {
    const before = g.members;
    const claims = ids.every((id) => before.some((m) => m.personId === id && !m.confirmed));
    const after = on
      ? [...before.filter((m) => !ids.includes(m.personId)), ...ids.map((personId) => ({ personId, confirmed: true }))]
      : before.filter((m) => !ids.includes(m.personId));
    const put = (members: GroupWithMembers["members"]) => setGroups((all) => all.map((x) => (x.id === g.id ? { ...x, members } : x)));
    const who = ids.length === 1 ? (students.find((s) => s.id === ids[0])?.name ?? "1 student") : `${ids.length} students`;
    void write({
      label: `${on ? "Added" : "Removed"} ${who} ${on ? "to" : "from"} ${g.name}`,
      key: `group:${g.id}`,
      apply: () => put(after),
      revert: () => put(before),
      commit: () => setMembers(g.id, ids, on),
      undoCommit: () => (claims ? restoreClaims(g.id, ids) : setMembers(g.id, ids, !on)),
    });
  };
  return { groups, group, setGroup, groupOn, inGroup, setIn };
}
