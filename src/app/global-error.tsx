"use client";

import { useEffect } from "react";
import "./globals.css";

// Only runs when the root layout itself crashes, so it brings its own html and body and uses plain elements.
export default function GlobalError({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <html lang="en">
      <body>
        <main className="student mx-auto flex min-h-dvh max-w-[430px] flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="text-[28px] leading-9 font-medium">That didn&apos;t load.</h1>
          {/* token-ok: the layout is gone, so no shared Button */}
          <button type="button" onClick={retry} className="h-[52px] w-full rounded-sheet bg-ink px-5 text-base font-medium text-bg">
            Try again
          </button>
          {/* token-ok: a plain anchor, the router may be the thing that broke */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="inline-flex h-[52px] w-full items-center justify-center rounded-sheet border border-line px-5 text-base font-medium text-ink">
            Go home
          </a>
        </main>
      </body>
    </html>
  );
}
