import { apexAddress } from "@/features/auth/host";
import { buttonVariants } from "@/ui/button-styles";
import { Wordmark } from "@/ui/wordmark";

export const metadata = { title: "No school here" };

// The proxy rewrites a subdomain no school holds to this page with a 404 (ADR 0055).
export default async function Page() {
  return (
    <main className="student mx-auto flex h-dvh max-w-[430px] flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+25dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <Wordmark className="text-[28px]" />
      <p className="mt-12 text-center text-[17px] text-balance text-ink-2">That school address doesn&apos;t exist. Check the link your adviser sent.</p>
      <a href={await apexAddress("/sign-in")} className={buttonVariants({ variant: "ink", size: "lg", className: "mt-8" })}>
        Sign in
      </a>
    </main>
  );
}
