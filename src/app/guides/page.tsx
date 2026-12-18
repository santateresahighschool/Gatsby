import type { Metadata } from "next";
import Link from "next/link";
import { GROUPS } from "@/features/guides/guides";
import { GuideFrame } from "@/features/guides/guide-page";
import { SITE } from "@/features/guides/types";

export const metadata: Metadata = {
  title: "Articles",
  description: "Answers for teachers, advisors and counselors running school sign-ups, check-in and volunteer hours.",
  alternates: { canonical: `${SITE}/guides` },
};

export default function Page() {
  return (
    <GuideFrame>
      <h1 className="display text-[28px] leading-9 sm:text-[40px] sm:leading-[48px]">Articles</h1>
      {GROUPS.map((g) => (
        <section key={g.heading} className="flex flex-col gap-1">
          <h2 className="pb-2 text-ink-3">{g.heading}</h2>
          {g.guides.map((a) => (
            <Link key={a.slug} href={`/guides/${a.slug}`} className="border-t border-line py-3 leading-6 text-ink hover:text-ink-2">
              {a.title}
            </Link>
          ))}
        </section>
      ))}
    </GuideFrame>
  );
}
