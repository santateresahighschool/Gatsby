"use client";

import { createContext, useContext } from "react";

export type Me = { name: string; grade: number | null };

const ViewerContext = createContext<Me>({ name: "", grade: null });

export const ViewerProvider = ViewerContext.Provider;
export const useViewer = () => useContext(ViewerContext);
