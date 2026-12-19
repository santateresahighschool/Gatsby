import type { Metadata } from "next";
import Link from "next/link";
import { GROUPS } from "@/features/guides/guides";
import { GuideFrame, label, wrap } from "@/features/guides/guide-page";
import { SITE } from "@/features/guides/types";

export const metadata: Metadata = {
  title: "Articles",
  description: "Answers for teachers, advisors and counselors running school sign-ups, check-in and volunteer hours.",
  alternates: { canonical: `${SITE}/guides` },
};

export default function Page() {
  return (
    <GuideFrame>
      <div className={`${wrap} flex flex-col gap-12`}>
        <div className="flex flex-col gap-3">
          <h1 className="text-[40px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[56px]">Articles</h1>
          <p className="text-pretty pt-2 text-[17px] leading-7 text-ink-2 sm:text-[20px] sm:leading-8">Step-by-step answers for teachers, advisors and counselors running sign-ups, check-in and volunteer hours.</p>
        </div>
        {GROUPS.map((g) => (
          <section key={g.heading} className="flex flex-col">
            <h2 className={`${label} pb-4`}>{g.heading}</h2>
            <div className="border-t border-line">
              {g.guides.map((a) => (
                <Link key={a.slug} href={`/guides/${a.slug}`} className="group flex items-baseline justify-between gap-4 sm:gap-6 border-b border-line py-6">
                  <span className="flex flex-col gap-1">
                    <span className="text-[20px] font-medium leading-7 tracking-[-0.015em] text-ink">{a.title}</span>
                    <span className="text-[15px] leading-6 text-ink-2">{a.description}</span>
                  </span>
                  <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-ink">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </GuideFrame>
  );
}
