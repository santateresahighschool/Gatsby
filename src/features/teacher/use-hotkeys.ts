"use client";

import { useEffect, useRef } from "react";

type Handler = (e: KeyboardEvent) => void;

function combo(e: KeyboardEvent) {
  const k = e.key === " " ? "space" : e.key.toLowerCase();
  return `${e.metaKey || e.ctrlKey ? "mod+" : ""}${e.shiftKey && k.length > 1 ? "shift+" : ""}${k}`;
}

function typing(e: KeyboardEvent) {
  const t = e.target;
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
}

export function layerOpen() {
  return !!document.querySelector('[role="dialog"],[data-popover]');
}

// Keys fire only when nobody is typing and no dialog or menu is open, except combos that start with mod.
export function useHotkeys(map: Record<string, Handler>, enabled = true) {
  const ref = useRef(map);
  useEffect(() => {
    ref.current = map;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.altKey) return;
      const key = combo(e);
      const fn = ref.current[key];
      if (!fn) return;
      if (!key.startsWith("mod+") && (typing(e) || layerOpen())) return;
      fn(e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}

// Esc backs out one layer: the most recently opened one closes first.
const layers: { close: () => void }[] = [];

export function useLayer(active: boolean, close: () => void) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!active) return;
    const layer = { close: () => closeRef.current() };
    layers.push(layer);
    return () => {
      const i = layers.indexOf(layer);
      if (i >= 0) layers.splice(i, 1);
    };
  }, [active]);
}

export function closeTopLayer() {
  const top = layers[layers.length - 1];
  if (!top) return false;
  top.close();
  return true;
}
