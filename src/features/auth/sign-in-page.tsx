import Link from "next/link";
import { Wordmark } from "@/ui/wordmark";
import { SignInForm } from "./sign-in-form";
import { SignInPortal } from "./sign-in-portal";
import type { NOTICE } from "./google-error";

// The form is keyed on what it opened with: a failed Google sign-in replaces the URL in place, and useState alone would ignore the new notice and email.
// Split screen after Supabase's login: the form on the left, a calm portal on the right that phones never see. The front page's buttons and every signed-out redirect land here.
export function SignInPage({
  initialEmail,
  initialStep,
  initialNotice,
  next,
  domains,
  shapes,
}: {
  domains: string[];
  shapes: Record<string, string>;
  initialEmail: string;
  initialStep: "email" | "code";
  initialNotice: keyof typeof NOTICE | null;
  next: string;
}) {
  return (
    <div data-sign-in className="grid min-h-dvh grid-cols-1 lg:grid-cols-[2fr_3fr]">
      <main className="flex min-h-dvh flex-col px-6 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+24px)] text-base lg:px-12">
        <div className="mx-auto w-full max-w-[340px]">
        <Link href="/" aria-label="Gatsby home" className="hit inline-flex h-11 w-fit items-center">
          <Wordmark className="text-[28px]" />
        </Link>
        </div>
        <div className="mx-auto flex w-full max-w-[340px] flex-1 flex-col justify-center py-10">
          <SignInForm key={`${initialNotice ?? ""}|${initialEmail}|${initialStep}`} initialEmail={initialEmail} initialStep={initialStep} initialNotice={initialNotice} next={next} domains={domains} shapes={shapes} />
        </div>
        <p className="mx-auto w-full max-w-[340px] text-left text-[13px] leading-5 text-pretty text-ink-3 lg:text-[12px]">
          By continuing, you agree to Gatsby&apos;s{" "}
          <Link href="/terms" className="-my-3 inline-block py-3 whitespace-nowrap underline underline-offset-2 hover:text-ink-2">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="-my-3 inline-block py-3 whitespace-nowrap underline underline-offset-2 hover:text-ink-2">
            Privacy Policy
          </Link>
          .
        </p>
      </main>
      <SignInPortal />
    </div>
  );
}
