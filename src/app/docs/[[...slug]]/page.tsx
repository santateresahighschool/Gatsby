import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DOCS, bySlug } from "@/features/docs/docs";
import { DocPage, DocsIndex } from "@/features/docs/docs-view";
import { SITE } from "@/features/guides/types";

export const dynamicParams = false;

export const generateStaticParams = () => [{ slug: [] }, ...DOCS.map((d) => ({ slug: [d.slug] }))];

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  if (!slug) return { title: "Docs", description: "How to run Gatsby at your school.", alternates: { canonical: `${SITE}/docs` } };
  const d = bySlug(slug[0]);
  if (!d || slug.length > 1) return {};
  return { title: d.title, description: d.description, alternates: { canonical: `${SITE}/docs/${d.slug}` } };
}

export default async function Page({ params }: Props) {
  const slug = (await params).slug;
  if (!slug) return <DocsIndex />;
  const d = slug.length === 1 ? bySlug(slug[0]) : undefined;
  if (!d) notFound();
  return <DocPage doc={d} />;
}
