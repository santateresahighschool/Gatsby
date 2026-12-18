"use client";

import { useCallback } from "react";
import { useTeacher } from "@/features/teacher/store";
import type { ActionRun } from "./registry";

// Turns an ActionRun id from the registry into the real thing. The registry stays plain data; this is the only place that knows the closures.
export function useRunAction(): (run: ActionRun) => void {
  const t = useTeacher();
  const { openCreate } = t;
  return useCallback(
    (run: ActionRun) => {
      if (run === "open-create") openCreate();
    },
    [openCreate],
  );
}
