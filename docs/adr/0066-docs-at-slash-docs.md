# 0066 How-to docs live at ourgatsby.com/docs, not on a subdomain

Status: accepted, 2026-12-18.

## Decision

Gatsby's how-to documentation is served at `/docs` on the apex, with one page per topic at `/docs/<slug>`: getting started, connect Canvas, import students, shifts and sign-ups, kiosk check-in, hours and review, for students, settings and API keys, and security and privacy. It is not a `docs.ourgatsby.com` subdomain. The content is static TypeScript in `src/features/docs/` (typed `Doc` pages, written from the shipped code), rendered with the public header and footer, a left sidebar whose search matches every page's words, and Previous and Next links. `src/proxy.ts` lists `/docs` and `/docs/*` as public, the sitemap lists every page, and the header, footer and the console rail and More sheet link to it. A node test holds the shape.

A subdomain was nearly free in code but not in everything else. `*.ourgatsby.com` routes to schools (ADR 0055), so `docs` is already a reserved school address, but the proxy would need a branch to rewrite that host to `/docs`, the Vercel project would need one more domain, and the session cookie scoped to `.ourgatsby.com` would ride along to a public static site. Docs on the apex share the front page's domain authority for search, need no DNS or proxy change, and can be linked with a relative path from a school's own address.

Docs state only what ships. Where a thing is a plan, such as a school's own AI key, the page says Coming and gives no steps. Canvas score sending is not built yet, and the Canvas page says so under Coming. A docs page never names a price or another product apart from Canvas, and never a customer school.

## Why

A new school's first questions are how and where, and the 30 articles at `/guides` answer what to use and why. Docs answer how in this product, so they sit beside the articles and leave their URLs alone (ADR 0053).

## Consequences

When a feature ships or changes, the page that describes it changes in the same PR. The Canvas, keys and Jev pages are the first to rewrite when those land.
