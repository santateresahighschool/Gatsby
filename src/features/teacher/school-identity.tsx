"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { SchoolClockProvider } from "@/lib/school-clock";

export type SchoolIdentity = { name: string; tz: string };

const SetContext = createContext<((v: SchoolIdentity) => void) | null>(null);
const NameContext = createContext<string>("");

// The school's name and zone ride in the layout props, and renaming the school must not refetch the layout (rule 9),
// so the shell holds them here and Settings changes them at once, with Undo, through useSetSchoolIdentity.
export function SchoolIdentityProvider({ name, tz, children }: SchoolIdentity & { children: React.ReactNode }) {
  const [seen, setSeen] = useState<SchoolIdentity>({ name, tz });
  const [own, setOwn] = useState<SchoolIdentity>({ name, tz });
  // A fresh layout (reload, or a refetch from another write) is the truth again, so its props replace the local copy.
  if (seen.name !== name || seen.tz !== tz) {
    setSeen({ name, tz });
    setOwn({ name, tz });
  }
  const set = useMemo(() => setOwn, []);
  return (
    <SetContext.Provider value={set}>
      <NameContext.Provider value={own.name}>
        <SchoolClockProvider tz={own.tz}>{children}</SchoolClockProvider>
      </NameContext.Provider>
    </SetContext.Provider>
  );
}

export const useSchoolName = () => useContext(NameContext);

// Null outside the console shell (Settings is only rendered inside it).
export const useSetSchoolIdentity = () => useContext(SetContext);
