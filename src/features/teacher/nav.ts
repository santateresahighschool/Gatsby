"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { backTarget, parentOf, step, type NavEvent } from "./nav-tree";

export { ROUTES, backTarget, parentOf, routeOf, step, type NavEvent, type Route } from "./nav-tree";

const KEY = "gatsby:nav";
let stack: string[] = [];
let pending: NavEvent["kind"] | null = null;
const subs = new Set<() => void>();

function save(next: string[]) {
  if (next === stack) return;
  stack = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(stack));
  } catch {}
  subs.forEach((f) => f());
}

function load(url: string) {
  let saved: string[] = [];
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(raw)) saved = raw.filter((x) => typeof x === "string");
  } catch {}
  // A reload or a browser back/forward into the app keeps the trail; a fresh visit (typed URL, texted link) starts one.
  const type = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
  const i = saved.lastIndexOf(url);
  stack = type === "reload" || type === "back_forward" ? (i >= 0 ? saved.slice(0, i + 1) : [url]) : [url];
  save([...stack]);
}

let first = true;
const here = () => window.location.pathname + window.location.search;

// Records every in-app navigation. Mounted once in the shell.
export function NavTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    load(here());
    const onPop = () => (pending = "pop");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const kind = pending ?? "push";
    pending = null;
    save(step(stack, { kind, url: here() }));
  }, [pathname, search]);

  // After a route change, focus lands on the new view's heading so a screen reader starts there.
  useEffect(() => {
    if (!first) {
      requestAnimationFrame(() => {
        const h = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("main [data-view-title]");
        if (!h) return;
        if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
        h.focus({ preventScroll: true });
      });
    }
    first = false;
  }, [pathname]);

  return null;
}

const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));
const snapshot = () => stack;
const EMPTY: string[] = [];
const server = () => EMPTY;

export function useBack() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const trail = useSyncExternalStore(subscribe, snapshot, server);
  const url = pathname + (search ? `?${search}` : "");
  const target = backTarget(trail, url);
  const go = useCallback(() => {
    if (!target) return false;
    if (target.history) {
      pending = "pop";
      router.back();
    } else {
      pending = "replace";
      router.replace(target.url);
    }
    return true;
  }, [router, target]);
  return { target, isRoot: !parentOf(url), back: go };
}
