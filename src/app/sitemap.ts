import type { MetadataRoute } from "next";
import { GUIDES } from "@/features/guides/guides";
import { SITE, UPDATED } from "@/features/guides/types";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/sign-in", "/pricing", "/privacy", "/terms", "/guides"].map((p) => ({ url: `${SITE}${p}`, lastModified: UPDATED }));
  return [...pages, ...GUIDES.map((g) => ({ url: `${SITE}/guides/${g.slug}`, lastModified: UPDATED }))];
}
