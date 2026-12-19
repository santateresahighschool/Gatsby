"use client";

import { useEffect } from "react";
import { toast } from "@/ui/toast";
import { useSchoolName } from "./school-identity";

// The one acknowledgment a new school gets: startSchool lands on its own address with ?live=1, and this says where it lives, once.
export function LiveToast() {
  const name = useSchoolName();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("live") !== "1") return;
    url.searchParams.delete("live");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    const address = window.location.host;
    const fail = () => toast.error("Couldn't copy. Select the address instead.");
    const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(address).then(() => toast.info("Copied"), fail) : fail());
    toast.info(`${name} is live at ${address}`, 10000, { label: "Copy", run: copy });
    // Reading the param once on arrival is the point; the name is whatever the school is called then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
