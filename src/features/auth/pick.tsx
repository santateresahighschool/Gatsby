"use client";

import { createContext, useContext, useState } from "react";

// The shift a signed-out visitor tapped on the front page, remembered as the place to land after sign-in.
type Pick = { shiftId: string | null; set: (id: string | null) => void };
const Ctx = createContext<Pick>({ shiftId: null, set: () => {} });

export function PickProvider({ children }: { children: React.ReactNode }) {
  const [shiftId, set] = useState<string | null>(null);
  return <Ctx.Provider value={{ shiftId, set }}>{children}</Ctx.Provider>;
}

export const usePick = () => useContext(Ctx);
