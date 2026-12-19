import { apexAddress } from "@/features/auth/host";
import { buttonVariants } from "@/ui/button-styles";
import { Wordmark } from "@/ui/wordmark";

export const metadata = { title: "No school here" };

// The proxy rewrites a subdomain no school holds to this page with a 404 (ADR 0055).
export default async function Page() {
  return (
    <main className="student mx-auto flex h-dvh max-w-[430px] flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+25dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <Wordmark className="text-[28px]" />
      <h1 className="mt-12 text-center text-[17px] font-normal text-balance text-ink-2">That school address doesn&apos;t exist. Check the link your adviser sent, or sign in with your school email at ourgatsby.com and we&apos;ll find your school.</h1>
      <a href={await apexAddress("/")} className={buttonVariants({ variant: "ink", size: "lg", className: "mt-8" })}>
        Open ourgatsby.com
      </a>
      <a href={await apexAddress("/sign-in")} className={buttonVariants({ variant: "quiet", size: "lg", className: "mt-1" })}>
        Sign in
      </a>
    </main>
  );
}
