import type { NextConfig } from "next";

// Security headers (ADR 0061). Google Identity Services (the sign-in button) and Cloudflare Turnstile (ADR 0060) are
// the only outside scripts. Next inlines its own bootstrap and the splash/JSON-LD tags, so script-src keeps
// 'unsafe-inline' rather than forcing every page dynamic for a nonce; the wins are framing, plugins, base and the
// short list of origins the browser may talk to. Resend, Canvas, Textbelt and web push are called from the server only.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "") ?? "";
const supabaseWs = supabase.replace(/^http/, "ws");
const gsi = "https://accounts.google.com/gsi/";
const turnstile = "https://challenges.cloudflare.com";
const dev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${gsi}client ${turnstile}${dev ? " 'unsafe-eval'" : ""}`,
  `style-src 'self' 'unsafe-inline' ${gsi}style`,
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${gsi} ${turnstile} ${supabase} ${supabaseWs} https://*.supabase.co wss://*.supabase.co${dev ? " ws: http://127.0.0.1:* http://localhost:*" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self' ${supabase} https://accounts.google.com`,
  "frame-ancestors 'none'",
  `frame-src ${gsi} ${turnstile}`,
].join("; ").replace(/ {2,}/g, " ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Camera is Paper In's sheet photo; everything else the app never asks for.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // <slug>.localhost reaches the dev server for per-school subdomains (ADR 0055).
  allowedDevOrigins: ["*.localhost"],
  // Paper In (ADR 0035) sends one downscaled sheet photo to a server action.
  // Tabbing back to a screen seen in the last 30s reuses the page already fetched instead of waiting on the server (Next 16's
  // dynamic default is 0). Writes call revalidatePath, which clears this cache, and a page is refetched after a minute away.
  experimental: { serverActions: { bodySizeLimit: "3mb" }, staleTimes: { dynamic: 30 } },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
