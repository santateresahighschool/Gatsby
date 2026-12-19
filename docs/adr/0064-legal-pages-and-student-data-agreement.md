# 0064 Legal pages say only what the code does, and districts get our side of the California agreement

Status: accepted, 2026-12-18.

## Decision

Gatsby has four public legal pages that share `LegalPage` and a "Last updated" date: `/privacy` for everyone, `/terms` with a section for schools and districts, `/student-data` for the staff who approve tools (the FERPA school-official role, COPPA school consent for the rare student under 13, the nine Education Code 49073.1 terms and SOPIPA's bans), and `/student-data/agreement`, which links the consortium's California NDPA v1.5 instead of copying it and gives our filled-in answers for Exhibits A, B, E, F and G. Every processor named on these pages is one the code calls today (Supabase, Vercel, Resend, Textbelt, OpenRouter for Paper In, Cloudflare Turnstile, Google sign-in, the school's Canvas, and the browser's push service), and a PR that adds a processor or a stored field updates `/privacy` and `/student-data` in the same change. Export and deletion requests start from prefilled mailto links to the support inbox until a self-serve path exists.

The pages claim no certification or seal. `docs/legal/README.md` holds the steps only Josh can take, ranked, with prices and links.

## Why

`/privacy` said Gatsby collected no photos while Paper In sends a photographed sheet of student names to a model through OpenRouter, which was not named, and a district reviewer would find that in minutes (launch gap 1). California districts ask for the CA-NDPA before staff may use a tool, and a vendor who has already filled in its side turns a weeks-long review into a signature (gap 2). The Student Privacy Pledge, the one self-signed badge in edtech, was retired in April 2025, every live seal needs a third-party review or a paid membership, and the FTC treats a seal you do not hold as deception, so an honest "no certification yet" is the only claim we can make today.

## Consequences

The commitments on these pages (72-hour breach notice, deletion within 30 days, a signed agreement back within 5 business days, 30 days of notice before charging) are promises Josh has to keep by hand until operator tools land. A lawyer still reviews the pages before the first outside district. If the consortium publishes a new California form version, the agreement page's link and exhibit answers move with it.
