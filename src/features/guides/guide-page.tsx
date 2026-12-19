import Image from "next/image";
import Link from "next/link";
import { SiteFooter, SiteHeader, SignInLink, EmailUs, inkPill, pill } from "@/features/home/site-chrome";
import { bySlug as docBySlug } from "@/features/docs/docs";
import { bySlug } from "./guides";
import { DEFAULT_DOC, DOC_FOR } from "./docs-links";
import { Toc } from "./toc";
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
      author: { "@type": "Person", name: "Joshua Hwang" },
      publisher: { "@type": "Organization", name: "Gatsby", url: SITE },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Guides", item: `${SITE}/guides` },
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

export const AUTHOR = "Joshua Hwang";
export const dateLabel = new Date(UPDATED).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export const wrap = "mx-auto w-full max-w-[768px] px-6";
export const label = "text-[12px] font-medium uppercase tracking-[0.08em] text-ink-2";

// The frame shared by the index and every article: the same header and footer as the front page and pricing around a 768 reading column.
export function GuideFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col text-base">
      <SiteHeader />
      <main className="flex flex-1 flex-col pt-12 pb-16">{children}</main>
      <SiteFooter />
    </div>
  );
}

const words = (g: Guide) => [g.answer, ...g.sections.flatMap((s) => s.body), ...g.fits, ...g.faq.flatMap((f) => [f.q, f.a])].join(" ").split(/\s+/).length;

export function GuidePage({ guide: g }: { guide: Guide }) {
  const related = g.related.map(bySlug).filter((r): r is Guide => !!r);
  const setup = docBySlug(DOC_FOR[g.slug] ?? DEFAULT_DOC);
  const toc = [
    ...g.sections.map((s, i) => ({ id: `step-${i + 1}`, text: `Step ${i + 1}: ${s.heading}` })),
    ...(g.fits.length ? [{ id: "fits", text: "Where Gatsby fits" }] : []),
    ...(g.faq.length ? [{ id: "faq", text: "FAQ" }] : []),
  ];
  const h2 = "scroll-mt-24 text-balance text-[28px] font-semibold leading-[1.3] tracking-[-0.02em] text-ink";
  const prose = "text-pretty text-[17px] leading-[1.8] text-ink-2";
  return (
    <GuideFrame>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(g) }} />
      <div className={`${wrap} flex flex-col`}>
        <Link href="/guides" className={`${label} inline-flex min-h-11 items-center self-start hover:text-ink`}>
          ← Guides
        </Link>
        <h1 className="text-balance pt-3 text-[40px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[56px]">{g.title}</h1>
        <p className="text-pretty pt-5 text-[17px] leading-7 text-ink-2 sm:text-[20px] sm:leading-8">
          <Rich text={g.answer} />
        </p>
        <div className="mt-8 flex items-start gap-3 border-b border-line pb-8 text-[15px] text-ink-2">
          <Image src="/founder.jpg" alt="" width={40} height={40} className="size-10 rounded-full object-cover" />
          <span>
            Written by <span className="font-medium text-ink">{AUTHOR}</span> · <span className="whitespace-nowrap">{dateLabel}</span> ·{" "}
            <span className="whitespace-nowrap">{Math.max(1, Math.round(words(g) / 230))} min read</span>
          </span>
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-[768px] px-6 pt-12 xl:max-w-none xl:grid-cols-[1fr_minmax(0,720px)_1fr]">
        <div className="hidden items-start justify-end pr-8 xl:flex">
          <Toc items={toc} />
        </div>
        <article className="flex min-w-0 flex-col gap-12">
          {g.sections.map((s, i) => (
            <section key={s.heading} className="flex flex-col gap-5">
              <h2 id={`step-${i + 1}`} className={h2}>
                Step {i + 1}: {s.heading}
              </h2>
              {s.body.map((p, j) => (
                <p key={j} className={prose}>
                  <Rich text={p} />
                </p>
              ))}
            </section>
          ))}
          {g.fits.length > 0 && (
            <section className="flex flex-col gap-5">
              <h2 id="fits" className={h2}>
                Where Gatsby fits
              </h2>
              {g.fits.map((p, j) => (
                <p key={j} className={prose}>
                  <Rich text={p} />
                </p>
              ))}
              {setup && (
                <p className={prose}>
                  The click-by-click version is <Rich text={`[${setup.title}](/docs/${setup.slug})`} />.
                </p>
              )}
            </section>
          )}
          {g.faq.length > 0 && (
            <section className="flex flex-col gap-5">
              <h2 id="faq" className={h2}>
                FAQ
              </h2>
              {g.faq.map((f) => (
                <div key={f.q} className="flex flex-col gap-2">
                  <h3 className="text-balance pt-3 text-[20px] font-semibold leading-7 tracking-[-0.01em] text-ink">{f.q}</h3>
                  <p className={prose}>
                    <Rich text={f.a} />
                  </p>
                </div>
              ))}
            </section>
          )}
          <section className="flex flex-col items-start gap-4 border-t border-line pt-8">
            <p className={prose}>Gatsby is free for students forever and free for schools during the limited beta.</p>
            <div className="flex flex-wrap items-center gap-2">
              <SignInLink className={`${pill} ${inkPill} h-11 px-6`} />
              {setup && (
                <Link href={`/docs/${setup.slug}`} className={`${pill} h-11 px-6`}>
                  See the setup steps
                </Link>
              )}
            </div>
            <EmailUs className={`${linkClass} inline-flex min-h-11 items-center`} />
          </section>
          {related.length > 0 && (
            <nav aria-label="Related articles" className="flex flex-col gap-2 border-t border-line pt-8">
              <h2 className={label}>Related</h2>
              {related.map((r) => (
                <Link key={r.slug} href={`/guides/${r.slug}`} className="py-1 text-[17px] leading-6 text-ink hover:text-ink-2">
                  {r.title}
                </Link>
              ))}
            </nav>
          )}
        </article>
      </div>
    </GuideFrame>
  );
}
