import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignIn } from "@/features/auth/sign-in";
import { claimAndRoute } from "@/features/auth/claim";
import { cleanNext, looksLikeEmail, normalizeEmail, safeNext } from "@/features/auth/email";
import type { FrontShift } from "@/features/auth/next-up";
import { untypedRpc } from "@/features/auth/untyped-rpc";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: { absolute: "Gatsby · Volunteer shifts and hours for Santa Teresa High School ASB" },
  description:
    "Gatsby is where Santa Teresa High School students and staff sign up for ASB volunteer shifts, check in at the door, and have their confirmed hours counted toward grades and stipends.",
};

type Params = { next?: string; step?: string; email?: string; google?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const next = cleanNext(params.next) ?? "";
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect(safeNext(next, await claimAndRoute()));

  // A failure, or the migration not being live yet, just hides the strip.
  const { data: shifts } = await Promise.resolve(untypedRpc<FrontShift[]>(supabase as never, "front_page_shifts")).catch(() => ({ data: null }));

  const email = normalizeEmail(params.email ?? "");
  return (
    <SignIn
      shifts={shifts ?? []}
      initialEmail={looksLikeEmail(email) ? email : ""}
      initialStep={params.step === "code" ? "code" : "email"}
      initialNotice={params.google === "blocked" || params.google === "failed" ? params.google : null}
      next={next}
    />
  );
}
