"use client";

import { createContext, useContext } from "react";

export type Me = { name: string; grade: number | null; hideOnBoard?: boolean };

const ViewerContext = createContext<Me>({ name: "", grade: null });

export const ViewerProvider = ViewerContext.Provider;
export const useViewer = () => useContext(ViewerContext);
