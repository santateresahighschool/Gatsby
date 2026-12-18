import Link from "next/link";
import { Wordmark } from "@/ui/wordmark";
import { SignInForm } from "./sign-in-form";

// Email code or Google, centered on its own page the way Linear's login is. The front page's buttons and every signed-out redirect land here.
export function SignInPage({
  initialEmail,
  initialStep,
  initialNotice,
  next,
}: {
  initialEmail: string;
  initialStep: "email" | "code";
  initialNotice: "blocked" | "failed" | null;
  next: string;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[340px] flex-col justify-center gap-10 px-6 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+10dvh)] text-base">
      <Link href="/" aria-label="Gatsby home" className="flex h-11 items-center justify-center">
        <Wordmark className="text-[26px]" />
      </Link>
      <SignInForm initialEmail={initialEmail} initialStep={initialStep} initialNotice={initialNotice} next={next} />
    </main>
  );
}
