import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader, inkPill, pill } from "@/features/home/site-chrome";

export const metadata: Metadata = { title: "Page not found" };

const column = "mx-auto flex w-full max-w-[1120px] flex-1 flex-col items-start gap-8 px-6 pt-16 pb-24 lg:px-10 lg:pt-24"; // token-ok: the public pages' 40px gutter, same as the header

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col text-base">
      <SiteHeader />
      <main className={column}>
        <h1 className="text-[40px] leading-[1.1] font-semibold tracking-[-0.035em] text-ink">That page doesn&apos;t exist.</h1>
        <Link href="/" className={`${pill} ${inkPill} h-11 px-6`}>
          Go home
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
