# 0060 Abuse protection is Vercel's firewall plus Cloudflare Turnstile, and DNS stays put

Status: accepted, 2026-12-18. Superseded in part by 0063: DNS no longer stays at Spaceship, it moved to Vercel's nameservers.

## Decision

DNS for ourgatsby.com stays at Spaceship and traffic goes straight to Vercel. Cloudflare is used for one thing, Turnstile, its free bot check, which runs as a script on the page and a server call, so it needs no DNS change and no proxy.

Turnstile guards the two forms a bot can use to cost us something. Sending a sign-in code (`sendCode`, from the email step and from Resend) and creating a school (`startSchool`) each take a token from the widget and verify it server-side against Cloudflare's siteverify before doing any work. The widget runs in `interaction-only` mode, so a normal visitor sees nothing and a suspicious one sees a checkbox. A token works once, so the form asks for a fresh one after every submit. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` turn it on, and both are set together in Production only: with both unset the widget is not drawn and the check passes, so local runs, previews and tests need no keys, and a preview hostname outside the widget's list never meets a challenge it cannot pass. With only the secret set every send is refused, and with only the site key set the widget runs but nothing is enforced. If Cloudflare itself is unreachable or answers 5xx, the visitor is let through, because the database throttles in `sign_in_check` and `create_school` still hold and a school should not be locked out by someone else's outage. A missing or rejected token is refused.

Rate limits are Vercel Firewall rules, set in the dashboard (Firewall, Configure), because they cost nothing to run and live where the traffic lands. The WAF rate limiter is on every plan and counts by IP in fixed windows; the Hobby plan allows one rate-limit rule and three custom rules in all, Pro allows 40. Three rules cover it, and the first is the only one that fits Hobby.

- Sign-in: path starts with `/sign-in` and method POST (server actions post to the page), 10 per 60 seconds per IP, action 429.
- Start: path starts with `/start` and method POST, 5 per 60 seconds per IP, action 429.
- Kiosk scans: path starts with `/c/`, 30 per 60 seconds per IP, action 429. A phone scans once, so this only touches a script walking codes; a school's whole room sharing one Wi-Fi address stays far under it because each phone makes one request.

Vercel's DDoS mitigation is automatic on every plan and needs no setup.

## Why

Vercel's own guidance is to connect visitors directly to its CDN, because a proxy in front hides the visitor's IP from the firewall, adds a hop, needs the Full (strict) SSL mode to avoid redirect loops, and can serve stale HTML after a deploy. Putting Cloudflare in front would buy a second WAF and bot rules we do not need yet, at the price of every one of those problems, plus a wildcard certificate to manage for the school subdomains of ADR 0055. Turnstile gives the one thing Vercel's firewall lacks, a human check on a form, without any of it. The scan route cannot take a challenge at all, since a phone arrives by QR code with no page to host a widget, so it gets a rate limit only and the database's own ticket checks.

## Consequences

The Content-Security-Policy needs `https://challenges.cloudflare.com` in `script-src`, `frame-src` and `connect-src`, or the widget loads blank and sign-in stays disabled. Someone behind a blocker that stops the Cloudflare script sees "The security check didn't load" and can still use Google sign-in, which does not go through Turnstile. The Turnstile widget is created for `ourgatsby.com` and `*.ourgatsby.com`. Moving DNS to Cloudflare later is a new ADR, and would also need Vercel's verified-proxy setup.
