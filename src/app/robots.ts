import type { MetadataRoute } from "next";
import { SITE } from "@/features/guides/types";

// Public pages are crawlable; the app behind sign-in is not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/teacher", "/kiosk", "/check-in", "/shifts", "/hours", "/leaderboard", "/api/", "/auth/", "/dev/", "/not-on-roster", "/join/", "/c/", "/start", "/schools"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
