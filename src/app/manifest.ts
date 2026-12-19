import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/shifts",
    name: "Gatsby",
    lang: "en-US",
    short_name: "Gatsby",
    start_url: "/shifts",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    shortcuts: [
      { name: "My hours", url: "/hours", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Check in", url: "/check-in", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
