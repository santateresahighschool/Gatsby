import type { Metadata, Viewport } from "next";
import { Inter, Jost } from "next/font/google";
import { Toaster } from "@/ui/toast";
import "./globals.css";

// avoid-ai-design-ignore: T1 (Inter is a deliberate choice, DESIGN.md)
const inter = Inter({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-inter",
  display: "swap",
});

// Futura sets the wordmark where the device has it (every Apple device does); Jost is the geometric stand-in everywhere else.
const jost = Jost({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-jost",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Gatsby", template: "%s · Gatsby" },
  applicationName: "Gatsby",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "Gatsby", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jost.variable}`}>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
