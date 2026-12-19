# 0063 ourgatsby.com DNS lives on Vercel

Status: accepted, 2026-12-18. Supersedes the "DNS stays at Spaceship" part of ADR 0060.

## Decision

The nameservers for ourgatsby.com are `ns1.vercel-dns.com` and `ns2.vercel-dns.com`, so Vercel runs the zone. Spaceship stays the registrar and holds only the domain's registration. The mail and verification records were copied into Vercel DNS before the switch: the Google site-verification TXT, the `_dmarc` TXT, the `resend._domainkey` DKIM TXT, and the `send` and `rsend` CNAMEs to `*.forge.rmta.net` that Resend uses for mail. Records are now edited in the Vercel project's Domains page or with the Vercel CLI, never at Spaceship.

DMARC is tightened from the monitoring-only `p=none` to `v=DMARC1; p=quarantine; adkim=r; aspf=r`, the second item of ADR 0062's missing list. Resend signs with the domain's own key, so DKIM aligns and sign-in codes keep arriving.

The gatsby Vercel project holds `*.ourgatsby.com` and `sths.ourgatsby.com` as domains, and Production has `NEXT_PUBLIC_ROOT_DOMAIN=ourgatsby.com`. `sths` was removed from the daisyclubs project, so ourdaisy.com is Daisy's primary domain again and Daisy no longer answers on any ourgatsby.com name.

## Why

Vercel issues a wildcard certificate only when it serves the domain's nameservers (or a delegated `_acme-challenge` record), and the per-school addresses of ADR 0055 need that wildcard, since every new school would otherwise wait on a hand-made record and a separate certificate. Moving only the nameservers keeps traffic going straight to Vercel, which is the property ADR 0060 wanted from "DNS stays put": with no proxy in front, the firewall still sees the visitor's IP. Only the DNS-location part of 0060 changes; Turnstile, the firewall rules and the decision against putting Cloudflare in front all stand.

## Consequences

The wildcard certificate and the `*` record are Vercel's to manage, so a new school's address resolves with no DNS work. A record added at Spaceship now does nothing, and a future mail provider's records belong in Vercel DNS. Spaceship's API key is no longer a way to change ourgatsby.com's records. The DMARC reports address still needs a mailbox or report service before `rua=` is added.

## Go-live state, 2026-12-18

Of ADR 0062's missing-records list, item 1 (wildcard) and item 2 (DMARC enforcement) are done here; item 3, the optional apex SPF and CAA records, is not added.
