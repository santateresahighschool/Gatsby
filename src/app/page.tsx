import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Home } from "@/features/home/home";
import { claimAndRoute } from "@/features/auth/claim";
import { cleanNext, safeNext } from "@/features/auth/email";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: { absolute: "Gatsby · Manage your student body, ASB and school staff" },
  description: "Gatsby runs sign-ups, QR check-in, volunteer hours and Canvas grades for a school's student body, so nobody retypes a clipboard into a spreadsheet again.",
};

type Params = { next?: string; step?: string; email?: string; google?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const next = cleanNext(params.next) ?? "";
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect(safeNext(next, await claimAndRoute()));
  // Sign-in used to live on this page, so its old links (?step=code, ?next=) still land on the form.
  if (params.next || params.step || params.email || params.google) {
    const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string"));
    redirect(`/sign-in?${q}`);
  }
  return <Home />;
}
