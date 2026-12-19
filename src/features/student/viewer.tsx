"use client";

import { createContext, useContext } from "react";

// `place` is the muted school, period and groups line, only for students.
export type Me = { name: string; grade: number | null; hideOnBoard?: boolean; place?: string };

const ViewerContext = createContext<Me>({ name: "", grade: null });

export const ViewerProvider = ViewerContext.Provider;
export const useViewer = () => useContext(ViewerContext);
