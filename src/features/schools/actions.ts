"use server";

import { redirect } from "next/navigation";
import { createSchool, slugStatus } from "@/db/schools";
import { landing } from "@/features/auth/claim";
import { startError } from "./copy";

// Creates the school, makes it the caller's active one and lands on its console home.
export async function startSchool(name: string, timezone: string, attest: boolean, slug: string): Promise<{ ok: false; error: string }> {
  const res = await createSchool(String(name ?? ""), String(timezone ?? ""), attest === true, String(slug ?? ""));
  if (!res.ok) return { ok: false, error: startError(res.code) };
  redirect(await landing());
}

// Live check for the address field: "free", "taken" or "bad".
export async function checkSlug(slug: string): Promise<string> {
  return slugStatus(String(slug ?? ""));
}
