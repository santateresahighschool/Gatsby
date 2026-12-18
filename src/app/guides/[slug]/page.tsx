import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GUIDES, bySlug } from "@/features/guides/guides";
import { GuidePage } from "@/features/guides/guide-page";
import { SITE } from "@/features/guides/types";

export const dynamicParams = false;

export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = bySlug((await params).slug);
  if (!g) return {};
  const url = `${SITE}/guides/${g.slug}`;
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: url },
    openGraph: { type: "article", title: g.title, description: g.description, url, siteName: "Gatsby" },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const g = bySlug((await params).slug);
  if (!g) notFound();
  return <GuidePage guide={g} />;
}
