import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DOCS, bySlug } from "@/features/docs/docs";
import { DocPage, DocsIndex } from "@/features/docs/docs-view";
import { publicMetadata } from "@/features/home/meta";

export const dynamicParams = false;

export const generateStaticParams = () => [{ slug: [] }, ...DOCS.map((d) => ({ slug: [d.slug] }))];

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  if (!slug) return publicMetadata("/docs", "Docs", "How to run Gatsby at your school.");
  const d = bySlug(slug[0]);
  if (!d || slug.length > 1) return {};
  return publicMetadata(`/docs/${d.slug}`, d.title, d.description, "article");
}

export default async function Page({ params }: Props) {
  const slug = (await params).slug;
  if (!slug) return <DocsIndex />;
  const d = slug.length === 1 ? bySlug(slug[0]) : undefined;
  if (!d) notFound();
  return <DocPage doc={d} />;
}
