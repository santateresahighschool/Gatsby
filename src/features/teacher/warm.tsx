"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// These console pages hold no data of their own (the views read the layout's), so prefetching them in full
// costs one tiny request each and turns every sidebar click into an instant client switch.
const PAGES = ["/teacher", "/teacher/review", "/teacher/signups", "/teacher/calendar", "/teacher/students"];

export function Warm() {
  const router = useRouter();
  useEffect(() => {
    const go = () => PAGES.forEach((href) => router.prefetch(href, { kind: "full" }));
    const id = "requestIdleCallback" in window ? requestIdleCallback(go) : setTimeout(go, 300);
    return () => ("cancelIdleCallback" in window ? cancelIdleCallback(id as number) : clearTimeout(id as ReturnType<typeof setTimeout>));
  }, [router]);
  return null;
}
