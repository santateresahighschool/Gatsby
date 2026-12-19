import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // <slug>.localhost reaches the dev server for per-school subdomains (ADR 0055).
  allowedDevOrigins: ["*.localhost"],
  // Paper In (ADR 0035) sends one downscaled sheet photo to a server action.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
