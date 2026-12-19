import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GUIDES, bySlug } from "@/features/guides/guides";
import { GuidePage } from "@/features/guides/guide-page";
import { publicMetadata } from "@/features/home/meta";

export const dynamicParams = false;

export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = bySlug((await params).slug);
  if (!g) return {};
  return publicMetadata(`/guides/${g.slug}`, g.title, g.description, "article");
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const g = bySlug((await params).slug);
  if (!g) notFound();
  return <GuidePage guide={g} />;
}
