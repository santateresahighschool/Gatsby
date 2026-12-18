import Link from "next/link";
import { Wordmark } from "@/ui/wordmark";
import { bySlug } from "./guides";
import { SITE, UPDATED, type Guide } from "./types";

const linkClass = "font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink-3";

// Turns "[text](/path)" inside a paragraph into links, leaving the rest as plain text.
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (!m) return p;
        return m[2].startsWith("/") ? (
          <Link key={i} href={m[2]} className={linkClass}>
            {m[1]}
          </Link>
        ) : (
          <a key={i} href={m[2]} className={linkClass}>
            {m[1]}
          </a>
        );
      })}
    </>
  );
}

export const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

function jsonLd(g: Guide) {
  const url = `${SITE}/guides/${g.slug}`;
  const graph: object[] = [
    {
      "@type": "Article",
      headline: g.title,
      description: g.description,
      datePublished: UPDATED,
      dateModified: UPDATED,
      mainEntityOfPage: url,
      author: { "@type": "Organization", name: "Gatsby", url: SITE },
      publisher: { "@type": "Organization", name: "Antiwhisper", url: "https://antiwhisper.com" },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Articles", item: `${SITE}/guides` },
        { "@type": "ListItem", position: 2, name: g.title, item: url },
      ],
    },
  ];
  if (g.faq.length)
    graph.push({
      "@type": "FAQPage",
      mainEntity: g.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: plain(f.a) } })),
    });
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

// The readable column shared by the index and every guide, in the same frame as the legal pages.
export function GuideFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[680px] flex-col px-6 pt-[calc(env(safe-area-inset-top)+32px)] pb-[calc(env(safe-area-inset-bottom)+24px)] text-base">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Gatsby home" className="inline-block py-2">
          <Wordmark className="text-[20px]" />
        </Link>
        <Link href="/sign-in" className="inline-flex h-8 items-center rounded-full bg-ink px-4 text-[13px] font-medium text-bg">
          Sign in
        </Link>
      </header>
      <main className="flex flex-1 flex-col gap-8 pt-8 pb-16">{children}</main>
      <footer className="flex flex-wrap items-center justify-center gap-x-5 text-base text-ink-2">
        <Link href="/" className="py-3 hover:text-ink">
          Home
        </Link>
        <Link href="/guides" className="py-3 hover:text-ink">
          Articles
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

export function GuidePage({ guide: g }: { guide: Guide }) {
  const related = g.related.map(bySlug).filter((r): r is Guide => !!r);
  return (
    <GuideFrame>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(g) }} />
      <article className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <Link href="/guides" className="text-ink-3 hover:text-ink-2">
            Articles
          </Link>
          <h1 className="display text-[28px] leading-9 sm:text-[40px] sm:leading-[48px]">{g.title}</h1>
          <p className="pt-2 text-[17px] leading-7 text-ink">
            <Rich text={g.answer} />
          </p>
        </div>
        {g.sections.map((s) => (
          <section key={s.heading} className="flex flex-col gap-3">
            <h2 className="text-[20px] font-medium">{s.heading}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="leading-7 text-ink-2">
                <Rich text={p} />
              </p>
            ))}
          </section>
        ))}
        {g.faq.length > 0 && (
          <section className="flex flex-col gap-4 border-t border-line pt-8">
            <h2 className="text-[20px] font-medium">Questions people ask</h2>
            {g.faq.map((f) => (
              <div key={f.q} className="flex flex-col gap-1">
                <h3 className="font-medium">{f.q}</h3>
                <p className="leading-7 text-ink-2">
                  <Rich text={f.a} />
                </p>
              </div>
            ))}
          </section>
        )}
        <section className="flex flex-col items-start gap-4 border-t border-line pt-8">
          <p className="leading-7 text-ink-2">
            Gatsby is free for students forever and free for schools during the limited beta, and anyone at a school that runs on it signs in with their school account. If your school is not on Gatsby yet, you can start it yourself, or districts can write to{" "}
            <a href="mailto:hello@antiwhisper.com" className={linkClass}>
              hello@antiwhisper.com
            </a>{" "}
            to talk it through.
          </p>
          <Link href="/sign-in" className="inline-flex h-10 items-center rounded-full bg-ink px-5 font-medium text-bg">
            Sign in to Gatsby
          </Link>
        </section>
        {related.length > 0 && (
          <nav aria-label="Related articles" className="flex flex-col gap-2 border-t border-line pt-8">
            <h2 className="text-ink-3">Related</h2>
            {related.map((r) => (
              <Link key={r.slug} href={`/guides/${r.slug}`} className="py-1 leading-6 text-ink hover:text-ink-2">
                {r.title}
              </Link>
            ))}
          </nav>
        )}
      </article>
    </GuideFrame>
  );
}
