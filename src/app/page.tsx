import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignIn } from "@/features/auth/sign-in";
import { claimAndRoute } from "@/features/auth/claim";
import { cleanNext, looksLikeEmail, normalizeEmail, safeNext } from "@/features/auth/email";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: { absolute: "Gatsby · Sign-ups, check-in and hours" },
  description: "Gatsby runs sign-ups, QR check-in and volunteer hours for schools and organizations, so nobody retypes a clipboard into a spreadsheet again.",
};

type Params = { next?: string; step?: string; email?: string; google?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const next = cleanNext(params.next) ?? "";
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect(safeNext(next, await claimAndRoute()));

  const email = normalizeEmail(params.email ?? "");
  return (
    <SignIn
      initialEmail={looksLikeEmail(email) ? email : ""}
      initialStep={params.step === "code" ? "code" : "email"}
      initialNotice={params.google === "blocked" || params.google === "failed" ? params.google : null}
      next={next}
    />
  );
}
