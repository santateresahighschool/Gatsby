"use server";

import { redirect } from "next/navigation";
import { setSchoolSource } from "@/db/school-canvas";
import { createSchool, slugStatus } from "@/db/schools";
import { passedChallenge } from "@/features/auth/challenge";
import { landing } from "@/features/auth/claim";
import { startError } from "./copy";

// Creates the school, makes it the caller's active one and lands on its console home.
export async function startSchool(name: string, timezone: string, attest: boolean, slug: string, challenge?: string, from?: string): Promise<{ ok: false; error: string; slug?: true }> {
  if (!(await passedChallenge(challenge))) return { ok: false, error: startError("challenge") };
  const res = await createSchool(String(name ?? ""), String(timezone ?? ""), attest === true, String(slug ?? ""));
  if (!res.ok) return { ok: false, error: startError(res.code), ...(res.code === "slug_taken" && { slug: true as const }) };
  // The article a school came from is a nicety: if saving it fails the school still starts.
  if (from) await setSchoolSource(from);
  const home = await landing();
  redirect(home.endsWith("/teacher") ? `${home}?tour=1&live=1` : home);
}

// Live check for the address field: "free", "taken" or "bad".
export async function checkSlug(slug: string): Promise<string> {
  return slugStatus(String(slug ?? ""));
}
