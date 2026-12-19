import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getSchoolName } from "@/db/schools";
import { appLabel, parseHost } from "@/lib/school-address";

const icons: MetadataRoute.Manifest["icons"] = [
  { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

// One manifest per address (ADR 0069). A school's subdomain installs as that school's app, opening at its own home (which
// sends each person to their screen) and scoped to that origin; the apex installs as Gatsby. The proxy skips this file, so
// the host is read here.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const host = parseHost((await headers()).get("host"), process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase() || null);
  const slug = host.kind === "school" ? host.slug : null;
  const name = slug ? ((await getSchoolName(slug)) ?? slug.toUpperCase()) : "Gatsby";
  return {
    id: "/",
    name,
    short_name: slug ? appLabel(name, slug) : "Gatsby",
    lang: "en-US",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fefdfc",
    theme_color: "#fefdfc",
    icons,
    shortcuts: slug
      ? [
          { name: "My hours", url: "/hours", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
          { name: "Check in", url: "/check-in", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
        ]
      : undefined,
  };
}
