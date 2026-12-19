# 0055 Each school's app lives at its own subdomain, and Daisy is a separate product

Status: accepted, 2026-12-18.

## Decision

The apex (ourgatsby.com) is the marketing site: the front page, pricing, guides, start and sign-in. A school's app lives at `<slug>.ourgatsby.com`, so Santa Teresa is `sths`, Lincoln is `lhs`, and so on. The existing `schools.slug` column is the subdomain. It is 2 to 20 lowercase letters, digits and single hyphens, never starting or ending with a hyphen, unique, and never a reserved word (www, app, api, admin, daisy, mail and the rest of `reserved_school_slug`). The start form suggests the initials of the school's name, checks the address as the founder types, and `create_school` takes it as `p_slug` (`bad_slug`, `slug_taken`). The migration rewrote any older slug that did not fit to initials of its name and left `sths` as it was.

`src/proxy.ts` reads the Host header against `NEXT_PUBLIC_ROOT_DOMAIN`. A name under the root that is not a valid slug, or a slug no school holds (one cached lookup a minute per server instance), is a 404 page. Pages for a school (`requirePerson`) open only on that school's own address: the apex, and another school's subdomain, redirect a signed-in person to the same path on their school's subdomain, so another school's data is never rendered under a mismatched host. Sign-in on the apex lands the person on their subdomain after the code step, and Google always returns through the apex, so Supabase's redirect list needs one address. The session cookie is set on `.ourgatsby.com` in production so it covers every subdomain, and stays host-only on `localhost`, where each `<slug>.localhost:3108` signs in on its own. With no root domain set (previews, a bare local run) the app behaves as one site, as before.

Daisy (ourdaisy.com) is a separate product and no longer serves `sths.ourgatsby.com`; that name belongs to Gatsby. Printed flyers, PDF footers and calendar feeds still carry Daisy's paths there, so on `sths` only, the proxy 308-redirects requests whose first path segment is a Daisy page (`src/lib/daisy-redirect.ts`: clubs, rpo, share, forms and the rest, none of them a Gatsby route) to the same path and query on ourdaisy.com.

## Why

A school gets an address it can print on a poster and say aloud, and tenancy shows in the URL rather than only in a database row. Reusing `slug` avoids a second name for the same thing, and the proxy-set headers keep the host logic out of every route.

## Consequences

Production needs the wildcard domain and the env var set (see the PR). A person in several schools opens each at its own subdomain through the picker. Join links and kiosk QR codes work on any address, because opening one is how someone gets onto a roster, and the next app page moves them to their school's address. Changing a slug later is not offered, since it would break every printed link.

Note, 2026-12-18: the example school in the Decision was renamed from a real school to a neutral one (Lincoln, `lhs`). A wording change only; the decision stands.

Go-live, 2026-12-18: the wildcard `*.ourgatsby.com` and `sths.ourgatsby.com` are domains on the gatsby Vercel project and `NEXT_PUBLIC_ROOT_DOMAIN=ourgatsby.com` is set in Production; DNS runs on Vercel (ADR 0063).
