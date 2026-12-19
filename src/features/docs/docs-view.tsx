import Link from "next/link";
import { Rich, label } from "@/features/guides/guide-page";
import { SiteFooter, SiteHeader } from "@/features/home/site-chrome";
import { DocsNav, type NavGroup } from "./docs-nav";
import { DOCS, GROUPS, ORDERED, textOf } from "./docs";
import { PlatformTabs } from "./platform-tabs";
import type { Doc } from "./types";

const groups: NavGroup[] = GROUPS.map((heading) => ({
  heading,
  items: DOCS.filter((d) => d.group === heading).map((d) => ({ slug: d.slug, title: d.title, text: textOf(d) })),
}));

const idOf = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The frame for the docs index and every page: the public header and footer around a sidebar and a reading column.
function Frame({ current, children }: { current?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col text-base">
      <SiteHeader />
      <main
        className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-8 px-6 pt-8 pb-16 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16 lg:px-[40px] lg:pt-12" // token-ok: the site header gutter
      >
        <DocsNav groups={groups} current={current} />
        <div className="flex min-w-0 max-w-[720px] flex-col">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

const title = "text-[40px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[56px]";

export function DocsIndex() {
  return (
    <Frame>
      <h1 className={title}>Docs</h1>
      <p className="pt-5 text-[20px] leading-8 text-ink-2">How to run Gatsby at your school, from the first sign-in to the last hour.</p>
      {groups.map((g) => (
        <section key={g.heading} className="flex flex-col pt-12">
          <h2 className={`${label} pb-4`}>{g.heading}</h2>
          <div className="border-t border-line">
            {DOCS.filter((d) => d.group === g.heading).map((d) => (
              <Link key={d.slug} href={`/docs/${d.slug}`} className="group flex items-baseline justify-between gap-6 border-b border-line py-5">
                <span className="flex flex-col gap-1">
                  <span className="text-[20px] font-medium leading-7 tracking-[-0.015em] text-ink">{d.title}</span>
                  <span className="text-[15px] leading-6 text-ink-2">{d.description}</span>
                </span>
                <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-ink">
                  →
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </Frame>
  );
}

export function DocPage({ doc }: { doc: Doc }) {
  const i = ORDERED.indexOf(doc);
  const prev = ORDERED[i - 1];
  const next = ORDERED[i + 1];
  const prose = "text-[17px] leading-[1.8] text-ink-2";
  const devices = doc.sections.filter((s) => s.platform);
  return (
    <Frame current={doc.slug}>
      <p className={label}>{doc.group}</p>
      <h1 className={`${title} pt-3`}>{doc.title}</h1>
      <p className="pt-5 text-[20px] leading-8 text-ink-2">{doc.description}</p>
      <div className="flex flex-col gap-12 pt-12">
        {devices.length > 0 && <PlatformTabs sections={devices} />}
        {doc.sections.filter((s) => !s.platform).map((s) => (
          <section key={s.heading} className="flex flex-col gap-5">
            <h2 id={idOf(s.heading)} className="scroll-mt-24 text-[28px] font-semibold leading-[1.3] tracking-[-0.02em] text-ink">
              {s.heading}
            </h2>
            {s.body.map((p, j) => (
              <p key={j} className={prose}>
                <Rich text={p} />
              </p>
            ))}
            {s.steps && (
              <ol className={`${prose} flex list-decimal flex-col gap-3 pl-6 marker:text-ink-3`}>
                {s.steps.map((t, j) => (
                  <li key={j} className="pl-1">
                    <Rich text={t} />
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
      <nav aria-label="More docs" className="mt-16 grid grid-cols-2 gap-4 border-t border-line pt-8">
        {prev ? (
          <Link href={`/docs/${prev.slug}`} className="flex min-h-11 flex-col gap-1">
            <span className={label}>Previous</span>
            <span className="text-[17px] font-medium text-ink">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/docs/${next.slug}`} className="flex min-h-11 flex-col items-end gap-1 text-right">
            <span className={label}>Next</span>
            <span className="text-[17px] font-medium text-ink">{next.title}</span>
          </Link>
        )}
      </nav>
    </Frame>
  );
}
