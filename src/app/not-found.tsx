import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader, inkPill, pill } from "@/features/home/site-chrome";
import { getMe, homeFor } from "@/features/auth/session";
import { Button } from "@/ui/button";
import { Wordmark } from "@/ui/wordmark";

export const metadata: Metadata = { title: "Page not found" };

const column = "mx-auto flex w-full max-w-[1120px] flex-1 flex-col items-start gap-8 px-6 pt-16 pb-24 lg:px-10 lg:pt-24"; // token-ok: the public pages' 40px gutter, same as the header

const back: Record<string, string> = { "/shifts": "Back to shifts", "/duties": "Back to duties", "/teacher": "Back to console" };

export default async function NotFound() {
  const me = await getMe();
  // Someone on a roster is in the app, not on the marketing site: one way back to their own home, no site header or footer.
  if (me) {
    const home = homeFor(me.person);
    return (
      <main className="student mx-auto flex min-h-dvh max-w-[430px] flex-col items-center justify-center gap-6 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-center">
        <Wordmark className="text-[28px]" />
        <h1 className="display text-[28px] leading-9">That page isn&apos;t here.</h1>
        <Link href={home} className="contents">
          <Button variant="ink" size="lg" tabIndex={-1}>
            {back[home]}
          </Button>
        </Link>
      </main>
    );
  }
  return (
    <div className="flex min-h-dvh flex-col text-base">
      <SiteHeader />
      <main className={column}>
        <h1 className="text-[40px] leading-[1.1] font-medium tracking-[-0.035em] text-ink">That page doesn&apos;t exist.</h1>
        <Link href="/" className={`${pill} ${inkPill} h-11 px-6`}>
          Go home
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
