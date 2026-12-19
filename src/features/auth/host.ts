import "server-only";
import { headers } from "next/headers";
import { addressUrl } from "@/lib/school-address";

// Where this request arrived, as the proxy read it (ADR 0055). `root` is null on previews and bare local runs, where
// the app is one site and none of the redirects below apply.
export async function requestHost() {
  const h = await headers();
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase() || null;
  return {
    root,
    host: h.get("x-forwarded-host") ?? h.get("host") ?? "",
    proto: h.get("x-forwarded-proto"),
    slug: h.get("x-gatsby-school"),
    apex: h.get("x-gatsby-apex") === "1",
    path: h.get("x-gatsby-path") ?? "/",
  };
}

// The address a signed-in person belongs at: null when they are already there or the app is not on subdomains,
// otherwise the same path on their own school's subdomain. Never shows another school's address.
export async function homeAddress(schoolSlug: string | null | undefined, path?: string): Promise<string | null> {
  const here = await requestHost();
  if (!here.root || !schoolSlug || (!here.apex && !here.slug) || here.slug === schoolSlug) return null;
  return addressUrl(here.host, here.root, schoolSlug, path ?? here.path, here.proto);
}

// The marketing site's address for a path, or just the path when the app is not on subdomains.
export async function apexAddress(path: string): Promise<string> {
  const here = await requestHost();
  return here.root ? addressUrl(here.host, here.root, null, path, here.proto) : path;
}
