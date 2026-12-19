import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInPage } from "@/features/auth/sign-in-page";
import { landing } from "@/features/auth/claim";
import { cleanNext, looksLikeEmail, normalizeEmail } from "@/features/auth/email";
import { createClient } from "@/lib/supabase/server";
import { listSignInDomains } from "@/features/auth/schools";

export const metadata: Metadata = { title: "Sign in" };

type Params = { next?: string; step?: string; email?: string; google?: string; notice?: string };

const NOTICES = ["blocked", "failed", "bad_code", "scan", "personal"] as const;
const noticeOf = ({ google, notice }: Params) => NOTICES.find((n) => n === (google === "blocked" || google === "failed" ? google : notice)) ?? null;

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const next = cleanNext(params.next) ?? "";
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect(await landing(next));

  const email = normalizeEmail(params.email ?? "");
  const { domains, shapes } = await listSignInDomains();
  return (
    <SignInPage
      initialEmail={looksLikeEmail(email) ? email : ""} initialStep={params.step === "code" ? "code" : "email"}
      initialNotice={noticeOf(params)}
      next={next}
      domains={domains}
      shapes={shapes}
    />
  );
}
