"use client";

import { useState } from "react";
import { lazyIdle } from "@/lib/lazy";
import { SheetLoading } from "./sheet-loading";

export type DialogProps = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  top?: string;
  instant?: boolean;
  sheet?: boolean;
  close?: boolean;
};

const Impl = lazyIdle<DialogProps>(() => import("./dialog-impl"), (p) => (p.open ? <SheetLoading /> : null));

// The dialog library loads after first paint, not with the page, and nothing mounts until a dialog first opens.
export function Dialog(props: DialogProps) {
  const [seen, setSeen] = useState(props.open);
  if (props.open && !seen) setSeen(true);
  return seen ? <Impl {...props} /> : null;
}
