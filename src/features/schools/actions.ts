"use server";

import { redirect } from "next/navigation";
import { createSchool } from "@/db/schools";
import { homeFor } from "@/features/auth/session";
import { startError } from "./copy";

// Creates the school, makes it the caller's active one and lands on its console home.
export async function startSchool(name: string, timezone: string, attest: boolean): Promise<{ ok: false; error: string }> {
  const res = await createSchool(String(name ?? ""), String(timezone ?? ""), attest === true);
  if (!res.ok) return { ok: false, error: startError(res.code) };
  redirect(homeFor(res.person));
}
