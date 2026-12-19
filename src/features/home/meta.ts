import type { Metadata } from "next";

// A public page's share card and canonical address; the root layout's metadataBase makes the path absolute. A child page's openGraph replaces the parent's, so the image from src/app/opengraph-image.tsx is named here too.
const image = { url: "/opengraph-image", width: 1200, height: 630, alt: "Gatsby" };

// Guides and docs articles pass "article"; every other public page is a "website".
export function publicMetadata(path: string, title: string, description: string, type: "website" | "article" = "website"): Metadata {
  return { title, description, alternates: { canonical: path }, openGraph: { type, title, description, url: path, siteName: "Gatsby", images: [image] }, twitter: { card: "summary_large_image", title, description, images: [image.url] } };
}
