"use client";

import { useEffect } from "react";
import Link from "next/link";
import { SiteFooter, SiteHeader, inkPill, pill, softPill } from "@/features/home/site-chrome";

const column = "mx-auto flex w-full max-w-[1120px] flex-1 flex-col items-start gap-8 px-6 pt-24 pb-24 lg:px-10 lg:pt-32"; // token-ok: the public pages' 40px gutter, same as the header

export default function ErrorPage({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="flex min-h-dvh flex-col text-base">
      <SiteHeader />
      <main className={column}>
        <h1 className="text-[40px] leading-[1.1] font-semibold tracking-[-0.035em] text-ink">That didn&apos;t load.</h1>
        <div className="flex flex-wrap gap-2">
          {/* token-ok: retry needs a button, not a link */}
          <button type="button" onClick={retry} className={`${pill} ${inkPill} h-11 px-6`}>
            Try again
          </button>
          <Link href="/" className={`${pill} ${softPill} h-11 px-6`}>
            Go home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
