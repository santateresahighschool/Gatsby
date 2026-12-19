import Link from "next/link";
import { Wordmark } from "@/ui/wordmark";

export type Section = { heading: string; body: React.ReactNode[] };

// A public, readable page for the privacy policy, the terms and the student data pages. No sign-in, no app chrome beyond a way home.
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: Section[] }) {
  return (
    <div className="student mx-auto flex min-h-dvh max-w-[640px] flex-col px-6 pt-[calc(env(safe-area-inset-top)+32px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <header>
        <Link href="/" aria-label="Gatsby home" className="-ml-1 inline-flex min-h-11 items-center px-1">
          <Wordmark className="text-[28px]" />
        </Link>
      </header>
      <main className="flex flex-1 flex-col gap-8 pt-10 pb-16">
        <div className="flex flex-col gap-2">
          <h1 className="display text-[28px] leading-9">{title}</h1>
          <p className="num text-ink-3">Last updated {updated}</p>
          <p className="pt-2 text-[17px] leading-7 text-ink-2">{intro}</p>
        </div>
        {sections.map((s) => (
          <section key={s.heading} className="flex flex-col gap-2">
            <h2 className="text-[20px] font-semibold leading-7">{s.heading}</h2>
            {s.body.map((p, i) => (
              <div key={i} className="leading-7 text-ink-2">
                {p}
              </div>
            ))}
          </section>
        ))}
      </main>
      <footer className="flex flex-wrap items-center justify-center gap-x-5 text-base text-ink-2">
        <a href="https://antiwhisper.com" className="basis-full py-3 text-center hover:text-ink">
          A product of Antiwhisper
        </a>
        <Link href="/" className="py-3 hover:text-ink">
          Home
        </Link>
        <Link href="/privacy" className="py-3 hover:text-ink">
          Privacy Policy
        </Link>
        <Link href="/terms" className="py-3 hover:text-ink">
          Terms
        </Link>
      </footer>
    </div>
  );
}
