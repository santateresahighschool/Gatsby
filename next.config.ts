import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Paper In (ADR 0035) sends one downscaled sheet photo to a server action.
  // staleTimes.dynamic: a tab visited in the last 30s reopens from the client cache instead of waiting on the
  // server again. Server actions that write (revalidatePath) still clear it, so a student's own change shows at once.
  experimental: { serverActions: { bodySizeLimit: "3mb" }, staleTimes: { dynamic: 30 } },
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
