import type { MetadataRoute } from "next";
import { DOCS } from "@/features/docs/docs";
import { GUIDES } from "@/features/guides/guides";
import { SITE, UPDATED } from "@/features/guides/types";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/sign-in", "/pricing", "/privacy", "/terms", "/student-data", "/student-data/agreement", "/guides", "/docs"].map((p) => ({ url: `${SITE}${p}`, lastModified: UPDATED }));
  return [...pages, ...GUIDES.map((g) => ({ url: `${SITE}/guides/${g.slug}`, lastModified: UPDATED })), ...DOCS.map((d) => ({ url: `${SITE}/docs/${d.slug}`, lastModified: UPDATED }))];
}
